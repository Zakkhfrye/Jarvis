"use client";
import { useCallback, useEffect, useState } from "react";
type Article = {title:string;url:string;publishedAt:string;source:string;category:string};
type Feed = {articles:Article[];sources:{source:string;category:string;status:string}[];checkedAt:string};
export function useNews(enabled:boolean) {
  const [feed,setFeed]=useState<Feed|null>(null);
  const [status,setStatus]=useState<"loading"|"ready"|"unavailable">("loading");
  const [revision,setRevision]=useState(0);
  const retry=useCallback(()=>setRevision(n=>n+1),[]);
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    let running=false;
    async function load(){
      if(running||controller.signal.aborted||document.hidden)return;
      running=true;
      try {
        const response=await fetch("/api/news",{signal:controller.signal,cache:"no-store"});
        if(!response.ok)throw new Error("News unavailable");
        const value=await response.json() as Feed;
        if(!Array.isArray(value.articles)||!Array.isArray(value.sources)||typeof value.checkedAt!=="string")throw new Error("Invalid news feed");
        if(!controller.signal.aborted){setFeed(value);setStatus("ready");}
      }catch{if(!controller.signal.aborted)setStatus("unavailable");}
      finally{running=false;}
    }
    void load();
    const visible=()=>{if(!document.hidden)void load();};
    const timer=window.setInterval(visible,900000);
    window.addEventListener("focus",visible);
    document.addEventListener("visibilitychange",visible);
    return()=>{controller.abort();clearInterval(timer);window.removeEventListener("focus",visible);document.removeEventListener("visibilitychange",visible);};
  },[enabled,revision]);
  const articles=(feed?.articles??[]).filter(a=>Date.parse(a.publishedAt)>=Date.now()-72*3600000);
  const partial=feed?.sources.some(s=>s.status!=="ready")??false;
  const summary=articles.length?(status==="unavailable"?"Last available headlines":articles.length+" recent headlines"):status==="loading"?"Loading headlines…":status==="unavailable"?"News unavailable":"No recent headlines";
  const detail=articles.length?articles[0].title:"Publisher news feeds";
  const lines=[summary,...articles.slice(0,3).map(a=>a.source+" · "+a.title),...(partial?["Some publisher feeds unavailable"]:[])];
  return {articles,status,summary,detail,lines,retry,partial,checkedAt:feed?.checkedAt,sources:feed?.sources??[]};
}
