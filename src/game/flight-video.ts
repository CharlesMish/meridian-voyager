import { ArrayBufferTarget, Muxer } from "webm-muxer";
import { makeFrontReplay } from "./front-replay";
import type { FlightTake } from "./flight-take";

export function videoType(withAudio: boolean) {
  return typeof VideoEncoder !== "undefined" && (!withAudio || typeof AudioEncoder !== "undefined") ? "video/webm" : "";
}

export async function flightMovie(take: FlightTake, view: "front" | "onboard", signal: AbortSignal, progress: (value: number) => void) {
  const width = 864, height = 486, fps = 24, sampleRate = 48000;
  const videoConfig: VideoEncoderConfig = {codec:"vp8",width,height,bitrate:2800000,framerate:fps,latencyMode:"realtime"};
  if (!videoType(!!take.audio) || !(await VideoEncoder.isConfigSupported(videoConfig)).supported) throw new Error("Video encoder unavailable.");
  const decoded = take.audio ? await new OfflineAudioContext(2,1,sampleRate).decodeAudioData(await take.audio.arrayBuffer()) : null;
  const channels = decoded?.numberOfChannels ?? 0;
  const audioConfig = {codec:"opus",sampleRate,numberOfChannels:channels,bitrate:128000};
  if (decoded && !(await AudioEncoder.isConfigSupported(audioConfig)).supported) throw new Error("Audio encoder unavailable.");
  signal.throwIfAborted();
  const target = new ArrayBufferTarget();
  const mux = new Muxer({target,video:{codec:"V_VP8",width,height,frameRate:fps},
    ...(decoded ? {audio:{codec:"A_OPUS",numberOfChannels:channels,sampleRate}} : {}),firstTimestampBehavior:"offset"});
  let failure: Error | undefined;
  const error = (e: Error) => { failure = e; };
  const canvas=document.createElement("canvas"), front=makeFrontReplay(canvas,take,{width,height});
  const video = new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error});
  let audio: AudioEncoder | undefined;
  try {
    video.configure(videoConfig);
    if (decoded) {
      audio = new AudioEncoder({output:(chunk,meta)=>mux.addAudioChunk(chunk,meta),error});
      audio.configure(audioConfig);
    }
    await front.prepare();
    const total = Math.max(1,Math.ceil(take.duration*fps)), audioLength=Math.round(take.duration*sampleRate);
    let cursor = 0;
    for(let i=0;i<total;i++) {
      signal.throwIfAborted(); if(failure)throw failure;
      const t=i/fps, end=Math.min(take.duration,(i+1)/fps);
      front.draw(t,view);
      const frame=new VideoFrame(canvas,{timestamp:Math.round(t*1e6),duration:Math.max(1,Math.round((end-t)*1e6))});
      try {video.encode(frame,{keyFrame:i%(2*fps)===0});} finally{frame.close();}
      while(audio && decoded && cursor<Math.round(end*sampleRate) && cursor<audioLength) {
        const n=Math.min(960,audioLength-cursor),samples=new Float32Array(n*channels);
        for(let c=0;c<channels;c++) samples.set(decoded.getChannelData(c).subarray(cursor,cursor+n),c*n);
        const chunk=new AudioData({format:"f32-planar",sampleRate,numberOfChannels:channels,numberOfFrames:n,
          timestamp:Math.round(cursor*1e6/sampleRate),data:samples});
        try {audio.encode(chunk);} finally{chunk.close();}
        cursor+=n;
      }
      if(i%8===0) {
        if(video.encodeQueueSize>8) await video.flush();
        progress(t);
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    await video.flush();if(audio)await audio.flush();
    signal.throwIfAborted();if(failure)throw failure;
    mux.finalize();return new Blob([target.buffer],{type:"video/webm"});
  } finally {
    if(video.state!=="closed")video.close();
    if(audio && audio.state!=="closed")audio.close();
    front.dispose();
  }
}
