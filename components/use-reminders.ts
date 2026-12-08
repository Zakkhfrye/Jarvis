"use client";
import { useCallback, useEffect, useState } from "react";
import { liveRequest } from "./live-client";
type Snapshot = {status:"disconnected"|"awaiting-sync"|"ready";list?:string;tasks:string[];updatedAt?:string};
export function useReminders(enabled:boolean) {
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [error,setError]=useState(false);
  const [revision,setRevision]=useState(0);
  const refresh=useCallback(()=>setRevision(n=>n+1),[]);
  useEffect(()=>{
    if(!enabled){setSnapshot(null);setError(false);return;}
    const controller=new AbortController();
    let running=false;
    async function load(){
      if(running||controller.signal.aborted||document.hidden)return;
      running=true;
      try{
        const value=await liveRequest<Snapshot>("reminders",{signal:controller.signal});
        if(!["disconnected","awaiting-sync","ready"].includes(value.status)||!Array.isArray(value.tasks)||value.tasks.some(t=>typeof t!=="string"))throw new Error("Invalid snapshot");
        if(!controller.signal.aborted){setSnapshot(value);setError(false);}
      }catch{if(!controller.signal.aborted){setError(true);setSnapshot(null);}}
      finally{running=false;}
    }
    void load();
    const visible=()=>{if(!document.hidden)void load();};
    const timer=window.setInterval(visible,60000);
    window.addEventListener("focus",visible);
    document.addEventListener("visibilitychange",visible);
    return()=>{controller.abort();clearInterval(timer);window.removeEventListener("focus",visible);document.removeEventListener("visibilitychange",visible);};
  },[enabled,revision]);
  const status=!enabled?"signed-out":error?"unavailable":snapshot?.status??"loading";
  const tasks=status==="ready"?snapshot?.tasks??[]:[];
  const summary=status==="ready"?tasks.length+" open "+(tasks.length===1?"reminder":"reminders"):status==="awaiting-sync"?"Run sync shortcut":status==="unavailable"?"Reminders unavailable":status==="loading"?"Loading reminders…":"Connect Apple Reminders";
  return {status,tasks,summary,list:snapshot?.list,updatedAt:snapshot?.updatedAt,refresh};
}
