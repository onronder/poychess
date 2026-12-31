'use client';
import { useEffect, useRef } from 'react';
export function usePlaytime(playerId:string|undefined,playing:boolean,onExpired:()=>void){
  const callback=useRef(onExpired);callback.current=onExpired;
  useEffect(()=>{
    if(!playerId)return;
    let cancelled=false,inFlight=false;
    const token=localStorage.getItem('poychess-profile-token');if(!token)return;
    async function beat(stop=false){
      if(inFlight&&!stop)return;inFlight=true;
      try{
        const response=await fetch('/api/activity',{method:'POST',keepalive:stop,headers:{'Content-Type':'application/json','X-Profile-Token':token!},body:JSON.stringify({playing:!stop&&playing&&document.visibilityState==='visible'})});
        if(response.status===401&&!cancelled)callback.current();
      }catch{/* Retry on the next heartbeat; no offline time is invented. */}finally{inFlight=false;}
    }
    void beat();const timer=setInterval(()=>void beat(),15000);
    const visibility=()=>void beat(),hide=()=>void beat(true);
    document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',hide);
    return()=>{cancelled=true;clearInterval(timer);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',hide);void beat(true);};
  },[playerId,playing]);
}
