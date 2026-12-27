import { db } from "./client";
import { useEffect, useState } from "react";
export type Announcement = {id:string;body:string;published_at:string;withdrawn_at?:string|null};
export type Control = {owner:boolean;elevated:boolean;suspended:boolean;maintenance:boolean;flags:{teams:boolean;category_suggestions:boolean};announcements:Announcement[]};
export const defaultControl: Control = {owner:false,elevated:false,suspended:false,maintenance:false,flags:{teams:true,category_suggestions:true},announcements:[]};
export async function controlState():Promise<Control> {
  const {data,error}=await db!.rpc("veylo_control_state");
  if(error) throw error;
  if(!data || typeof data.owner!=="boolean") throw Error("Control unavailable");
  return data;
}
export function useControl() {
  const [control,set]=useState(defaultControl);
  const [available,ready]=useState(false);
  async function reload() {
    try { const next=await controlState();set(next);ready(true);return next; }
    catch {ready(false);set(c=>({...c,elevated:false}));return null;}
  }
  useEffect(()=>{
    let active=true;
    async function load(){
      try{const next=await controlState();if(active){set(next);ready(true);}}
      catch{if(active){ready(false);set(c=>({...c,elevated:false}));}}
    }
    void load();
    const timer=setInterval(load,30000);
    const {data}=db!.auth.onAuthStateChange((event)=>{
      // The initial request above already covers the current identity.
      if(event!=="INITIAL_SESSION") setTimeout(()=>{if(active) void load()},0);
    });
    window.addEventListener("focus",load);
    return ()=>{active=false;clearInterval(timer);data.subscription.unsubscribe();window.removeEventListener("focus",load)};
  },[]);
  return {control,available,reload};
}
