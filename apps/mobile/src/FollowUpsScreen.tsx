import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { supabase } from './lib/supabase';

type Notice = { id:string; saved_lead_id:string|null; notification_type:string; title:string; body:string; due_at:string|null; read_at:string|null; created_at:string };
export default function FollowUpsScreen({userId,onOpenCRM}:{userId:string;onOpenCRM:()=>void}) {
  const [items,setItems]=useState<Notice[]>([]);
  const [enabled,setEnabled]=useState(true);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const refresh=useCallback(async()=>{
    if(!supabase)return;
    setLoading(true);setError('');
    const [prefs,notices]=await Promise.all([
      supabase.from('user_notification_preferences').select('in_app_enabled').eq('user_id',userId).maybeSingle(),
      supabase.from('user_notifications').select('id,saved_lead_id,notification_type,title,body,due_at,read_at,created_at').eq('user_id',userId).order('created_at',{ascending:false}).limit(100)
    ]);
    if(prefs.error)setError(prefs.error.message);
    else setEnabled(prefs.data?.in_app_enabled??true);
    if(notices.error)setError(notices.error.message);
    else setItems((notices.data??[]) as Notice[]);
    setLoading(false);
  },[userId]);
  useEffect(()=>{void refresh();},[refresh]);
  async function savePreference(value:boolean){
    if(!supabase)return;
    setBusy(true);setError('');setMessage('');
    const {error}=await supabase.from('user_notification_preferences').upsert({user_id:userId,in_app_enabled:value},{onConflict:'user_id'});
    if(error)setError(error.message);else{setEnabled(value);setMessage('Reminder preference saved.');}
    setBusy(false);
  }
  async function markRead(id:string){
    if(!supabase)return;
    setBusy(true);
    const {error}=await supabase.from('user_notifications').update({read_at:new Date().toISOString()}).eq('id',id).eq('user_id',userId);
    if(error)setError(error.message);else await refresh();
    setBusy(false);
  }
  async function clearRead(){
    if(!supabase)return;
    setBusy(true);
    const {error}=await supabase.from('user_notifications').delete().eq('user_id',userId).not('read_at','is',null);
    if(error)setError(error.message);else{setMessage('Read notifications cleared.');await refresh();}
    setBusy(false);
  }
  const unread=items.filter(x=>!x.read_at).length;
  return <ScrollView style={s.scroll} contentContainerStyle={s.content}>
    <View style={s.hero}><Text style={s.eyebrow}>MODULE 08 · AUTOMATION</Text><Text style={s.title}>Follow-ups & alerts</Text><Text style={s.copy}>Never lose track of a planned client follow-up. Reminders stay private to your account.</Text></View>
    <View style={s.stats}><View style={s.stat}><Text style={s.number}>{items.length}</Text><Text style={s.muted}>Total alerts</Text></View><View style={s.stat}><Text style={s.number}>{unread}</Text><Text style={s.muted}>Unread</Text></View></View>
    {!!error&&<Text style={s.error}>{error}</Text>}{!!message&&<Text style={s.success}>{message}</Text>}
    <View style={s.card}>
      <View style={s.preferenceRow}><View style={{flex:1,gap:4}}><Text style={s.cardTitle}>In-app reminders</Text><Text style={s.muted}>Show due and overdue follow-ups in your notification inbox.</Text></View><Switch value={enabled} onValueChange={savePreference} disabled={busy} trackColor={{false:'#334155',true:'#2d806d'}} thumbColor={enabled?'#9debd3':'#94a3b8'}/></View>
      <View style={s.divider}/><View style={{gap:4}}><Text style={s.cardTitle}>Push notifications</Text><Text style={s.muted}>Device push delivery will be enabled after push-token registration and delivery testing. No push messages are sent yet.</Text><Text style={s.pending}>Not enabled in this release</Text></View>
    </View>
    <View style={s.sectionHead}><Text style={s.sectionTitle}>Notification inbox</Text><Pressable onPress={()=>void refresh()}><Text style={s.link}>Refresh</Text></Pressable></View>
    {loading?<ActivityIndicator color="#77e0bd"/>:items.length===0?<View style={s.empty}><Text style={s.cardTitle}>No reminders yet</Text><Text style={s.muted}>Set a follow-up date on any CRM lead. Due reminders appear here after the scheduled reminder worker runs.</Text><Pressable onPress={onOpenCRM} style={s.button}><Text style={s.buttonText}>Open CRM</Text></Pressable></View>:
      items.map(item=><View key={item.id} style={[s.notice,!item.read_at&&s.unread]}>
        <View style={s.noticeTop}><Text style={s.cardTitle}>{item.title}</Text><Text style={s.badge}>{item.notification_type==='follow_up_overdue'?'OVERDUE':item.notification_type==='follow_up_due'?'DUE':'INFO'}</Text></View>
        <Text style={s.copy}>{item.body}</Text><Text style={s.muted}>{item.due_at?'Due '+new Date(item.due_at).toLocaleString():'Created '+new Date(item.created_at).toLocaleString()}</Text>
        <View style={s.actions}>{!!item.saved_lead_id&&<Pressable onPress={onOpenCRM}><Text style={s.link}>Open CRM</Text></Pressable>}{!item.read_at&&<Pressable disabled={busy} onPress={()=>void markRead(item.id)}><Text style={s.link}>Mark read</Text></Pressable>}</View>
      </View>)}
    {!!items.some(x=>x.read_at)&&<Pressable disabled={busy} onPress={()=>void clearRead()} style={s.clear}><Text style={s.clearText}>Clear read notifications</Text></Pressable>}
    <Text style={s.footer}>The reminder worker is idempotent and never contacts prospects. Scheduling must be configured securely in Supabase Cron or an external scheduler.</Text>
  </ScrollView>;
}
const s=StyleSheet.create({
 scroll:{flex:1,backgroundColor:'#090d18'},content:{padding:16,paddingBottom:30,gap:13},hero:{gap:7,paddingTop:7},eyebrow:{color:'#77e0bd',fontSize:10,fontWeight:'900',letterSpacing:1.2},title:{color:'#f7f8fc',fontSize:26,fontWeight:'900'},copy:{color:'#a8b1c5',fontSize:12,lineHeight:18},stats:{flexDirection:'row',gap:9},stat:{flex:1,backgroundColor:'#111a2b',borderWidth:1,borderColor:'#28364e',borderRadius:12,padding:13,gap:4},number:{color:'#77e0bd',fontSize:22,fontWeight:'900'},muted:{color:'#8f9bb0',fontSize:10,lineHeight:16},card:{backgroundColor:'#111a2b',borderWidth:1,borderColor:'#28364e',borderRadius:14,padding:14,gap:12},preferenceRow:{flexDirection:'row',alignItems:'center',gap:12},cardTitle:{color:'#f7f8fc',fontSize:13,fontWeight:'800'},divider:{height:1,backgroundColor:'#28364e'},pending:{color:'#e9c27b',fontSize:10,fontWeight:'800'},sectionHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:5},sectionTitle:{color:'#f7f8fc',fontSize:16,fontWeight:'900'},link:{color:'#77e0bd',fontSize:11,fontWeight:'800'},notice:{backgroundColor:'#111a2b',borderWidth:1,borderColor:'#28364e',borderRadius:12,padding:13,gap:7},unread:{borderColor:'#77e0bd'},noticeTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},badge:{color:'#77e0bd',fontSize:9,fontWeight:'900'},actions:{flexDirection:'row',justifyContent:'flex-end',gap:18,marginTop:3},empty:{alignItems:'center',gap:9,padding:18,backgroundColor:'#111a2b',borderRadius:12,borderWidth:1,borderColor:'#28364e'},button:{backgroundColor:'#77e0bd',paddingHorizontal:15,paddingVertical:10,borderRadius:9},buttonText:{color:'#08111d',fontSize:11,fontWeight:'900'},clear:{alignSelf:'flex-end',padding:8},clearText:{color:'#f0a2a2',fontSize:10,fontWeight:'800'},error:{color:'#ff9e9e',fontSize:11},success:{color:'#77e0bd',fontSize:11},footer:{color:'#748198',fontSize:10,lineHeight:16,marginTop:5}
});
