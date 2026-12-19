import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { addActivity, loadActivities, loadCRM, loadUnassigned, removeCRM, saveBusiness, saveSocial, updateCRM, CRM_STAGES, type CRMActivity, type CRMLead, type CRMStage } from './lib/crm';
type CandidateState = Awaited<ReturnType<typeof loadUnassigned>>;
const FILTERS=['all',...CRM_STAGES] as const;
export default function CRMScreen({userId}:{userId:string}) {
  const [leads,setLeads]=useState<CRMLead[]>([]);
  const [candidates,setCandidates]=useState<CandidateState>({businesses:[],socials:[]});
  const [activities,setActivities]=useState<CRMActivity[]>([]);
  const [filter,setFilter]=useState<string>('all');
  const [search,setSearch]=useState('');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [tags,setTags]=useState<Record<string,string>>({});
  const [activity,setActivity]=useState<Record<string,string>>({});
  const [expanded,setExpanded]=useState<Record<string,boolean>>({});
  const refresh=useCallback(async()=>{
    setLoading(true);setError('');
    try {
      const rows=await loadCRM(userId);
      const [pool,history]=await Promise.all([loadUnassigned(userId),loadActivities(userId,rows.map(x=>x.id))]);
      setLeads(rows);setCandidates(pool);setActivities(history);
    } catch(e) {setError(e instanceof Error?e.message:'Could not load CRM.');}
    finally {setLoading(false);}
  },[userId]);
  useEffect(()=>{void refresh();},[refresh]);
  const filtered=useMemo(()=>leads.filter(l=>{
    const title=l.business_leads?.business_name||l.social_opportunities?.author_name||l.social_opportunities?.platform||'Saved lead';
    const matches=filter==='all'||l.crm_status===filter;
    return matches&&(!search.trim()||title.toLowerCase().includes(search.trim().toLowerCase())||
      (l.business_leads?.public_email||'').toLowerCase().includes(search.trim().toLowerCase())||
      (l.tags||[]).some(t=>t.toLowerCase().includes(search.trim().toLowerCase())));
  }),[leads,filter,search]);
  const stats=useMemo(()=>({total:leads.length,open:leads.filter(x=>!['won','lost'].includes(x.crm_status)).length,won:leads.filter(x=>x.crm_status==='won').length,followups:leads.filter(x=>x.next_follow_up_at&&Date.parse(x.next_follow_up_at)<=Date.now()).length}),[leads]);
  async function run(key:string,fn:()=>Promise<void>,message:string) {
    setBusy(key);setError('');setNotice('');
    try {await fn();setNotice(message);await refresh();}
    catch(e){setError(e instanceof Error?e.message:'CRM action failed.');}
    finally{setBusy('');}
  }
  const title=(l:CRMLead)=>l.business_leads?.business_name||l.social_opportunities?.author_name||l.social_opportunities?.platform||'Saved lead';
  const url=(l:CRMLead)=>l.business_leads?.website_url||l.business_leads?.source_url||l.social_opportunities?.post_url||'';
  const open=(u:string)=>{void Linking.openURL(u).catch(()=>setError('Could not open source link.'));};
  return <ScrollView style={s.scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <View style={s.hero}><Text style={s.eyebrow}>MODULE 07 · CLIENT PIPELINE</Text><Text style={s.title}>Your CRM workspace</Text><Text style={s.subtitle}>Save promising prospects, track every stage, keep notes and plan follow-ups.</Text></View>
    <View style={s.stats}><View style={s.stat}><Text style={s.statN}>{stats.total}</Text><Text style={s.statL}>Saved</Text></View><View style={s.stat}><Text style={s.statN}>{stats.open}</Text><Text style={s.statL}>Open</Text></View><View style={s.stat}><Text style={s.statN}>{stats.won}</Text><Text style={s.statL}>Won</Text></View><View style={s.stat}><Text style={s.statN}>{stats.followups}</Text><Text style={s.statL}>Due</Text></View></View>
    {!!error&&<View style={s.error}><Text style={s.errorText}>{error}</Text></View>}{!!notice&&<Text style={s.notice}>{notice}</Text>}
    <View style={s.sectionHead}><Text style={s.sectionTitle}>Discovery inbox</Text><Text style={s.muted}>{candidates.businesses.length+candidates.socials.length} candidates not in CRM</Text></View>
    {loading?<ActivityIndicator color="#77e0bd"/>:
      candidates.businesses.length+candidates.socials.length===0?<View style={s.empty}><Text style={s.cardTitle}>Inbox is clear</Text><Text style={s.muted}>New discoveries will appear here so you can add them to your pipeline.</Text></View>:
      [...candidates.businesses.map(x=>({id:x.id,type:'business' as const,title:x.business_name,detail:[x.city,x.country].filter(Boolean).join(', '),score:x.lead_score})),
       ...candidates.socials.map(x=>({id:x.id,type:'social' as const,title:x.author_name||x.platform,detail:x.platform+' · '+x.post_text.slice(0,90),score:x.lead_score}))].slice(0,20).map(x=>
        <View style={s.candidate} key={x.type+x.id}><View style={{flex:1,gap:3}}><Text style={s.cardTitle}>{x.title}</Text><Text style={s.muted}>{x.detail||'Public discovery candidate'} · Score {x.score}</Text></View>
          <Pressable disabled={!!busy} onPress={()=>void run(x.id,()=>x.type==='business'?saveBusiness(userId,x.id):saveSocial(userId,x.id),'Lead added to CRM.')} style={s.add}><Text style={s.addText}>{busy===x.id?'Saving…':'Add'}</Text></Pressable>
        </View>)}
    <View style={s.sectionHead}><Text style={s.sectionTitle}>Saved pipeline</Text><Pressable onPress={()=>void refresh()}><Text style={s.link}>Refresh</Text></Pressable></View>
    <TextInput value={search} onChangeText={setSearch} placeholder="Search name, email or tag…" placeholderTextColor="#7f8ca4" style={s.input}/>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>{FILTERS.map(x=><Pressable key={x} onPress={()=>setFilter(x)} style={[s.filter,filter===x&&s.filterActive]}><Text style={[s.filterText,filter===x&&s.filterTextActive]}>{x==='all'?'All':x[0].toUpperCase()+x.slice(1)}</Text></Pressable>)}</ScrollView>
    {loading?<View style={s.empty}><ActivityIndicator color="#77e0bd"/><Text style={s.muted}>Loading saved pipeline…</Text></View>:
      filtered.length===0?<View style={s.empty}><Text style={s.cardTitle}>No matching CRM records</Text><Text style={s.muted}>Add a candidate from the inbox or change your filter.</Text></View>:
      filtered.map(l=><View key={l.id} style={s.card}>
        <View style={s.cardTop}><View style={{flex:1,gap:4}}><Text style={s.cardTitle}>{title(l)}</Text><Text style={s.muted}>{l.business_leads?'Business lead':l.social_opportunities?.platform+' opportunity'} · {l.business_leads?.city||l.business_leads?.country||'Public source'}</Text></View><Text style={s.score}>{l.business_leads?.lead_score??l.social_opportunities?.lead_score??0}/100</Text></View>
        <View style={s.stageWrap}>{CRM_STAGES.map(stage=><Pressable key={stage} disabled={!!busy} onPress={()=>void run(l.id,()=>updateCRM(userId,l.id,{crm_status:stage}),'Pipeline stage updated.')} style={[s.stage,l.crm_status===stage&&s.stageActive]}><Text style={[s.stageText,l.crm_status===stage&&s.stageTextActive]}>{stage}</Text></Pressable>)}</View>
        <View style={s.row}><Text style={s.label}>Priority</Text>{(['low','normal','high'] as const).map(p=><Pressable key={p} onPress={()=>void run(l.id,()=>updateCRM(userId,l.id,{priority:p}),'Priority updated.')} style={[s.priority,l.priority===p&&s.priorityActive]}><Text style={s.priorityText}>{p}</Text></Pressable>)}</View>
        <Text style={s.label}>Private notes</Text><TextInput multiline value={notes[l.id]??l.notes??''} onChangeText={v=>setNotes(p=>({...p,[l.id]:v}))} placeholder="Requirements, conversation history, next action…" placeholderTextColor="#7f8ca4" style={[s.input,s.multiline]}/>
        <Pressable disabled={!!busy} onPress={()=>void run(l.id,()=>updateCRM(userId,l.id,{notes:notes[l.id]??l.notes??''}),'Notes saved.')} style={s.smallButton}><Text style={s.smallButtonText}>Save notes</Text></Pressable>
        <Text style={s.label}>Tags (comma separated)</Text><TextInput value={tags[l.id]??(l.tags||[]).join(', ')} onChangeText={v=>setTags(p=>({...p,[l.id]:v}))} placeholder="hot lead, website redesign" placeholderTextColor="#7f8ca4" style={s.input}/>
        <Pressable disabled={!!busy} onPress={()=>void run(l.id,()=>updateCRM(userId,l.id,{tags:(tags[l.id]??(l.tags||[]).join(', ')).split(',').map(x=>x.trim().slice(0,32)).filter(Boolean).slice(0,10)}),'Tags saved.')} style={s.smallButton}><Text style={s.smallButtonText}>Save tags</Text></Pressable>
        <Text style={s.label}>Follow-up date (ISO format)</Text><TextInput defaultValue={l.next_follow_up_at||''} placeholder="2026-12-20T18:00:00+05:00" placeholderTextColor="#7f8ca4" style={s.input} onEndEditing={e=>{const v=e.nativeEvent.text.trim();if(!v||!Number.isNaN(Date.parse(v)))void run(l.id,()=>updateCRM(userId,l.id,{next_follow_up_at:v||null}),'Follow-up saved.');else setError('Use a valid date/time such as 2026-12-20T18:00:00+05:00.');}}/>
        {!!url(l)&&<Pressable onPress={()=>open(url(l))} style={s.smallButton}><Text style={s.smallButtonText}>Open source ↗</Text></Pressable>}
        <Pressable onPress={()=>setExpanded(p=>({...p,[l.id]:!p[l.id]}))} style={s.smallButton}><Text style={s.smallButtonText}>{expanded[l.id]?'Hide':'Show'} activity timeline ({activities.filter(a=>a.saved_lead_id===l.id).length})</Text></Pressable>
        {expanded[l.id]&&<View style={s.activityBox}><TextInput value={activity[l.id]||''} onChangeText={v=>setActivity(p=>({...p,[l.id]:v}))} placeholder="Record a call, meeting or note…" placeholderTextColor="#7f8ca4" style={s.input}/><Pressable disabled={!!busy||!(activity[l.id]||'').trim()} onPress={()=>void run(l.id,()=>addActivity(userId,l.id,activity[l.id]),'Activity saved.')} style={s.add}><Text style={s.addText}>Add activity</Text></Pressable>{activities.filter(a=>a.saved_lead_id===l.id).map(a=><View key={a.id} style={s.activityItem}><Text style={s.muted}>{new Date(a.occurred_at).toLocaleString()}</Text><Text style={s.detail}>{a.body}</Text></View>)}</View>}
        <Pressable onPress={()=>Alert.alert('Remove from CRM?','This removes the saved CRM record. The original discovery candidate remains in your account.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>void run(l.id,()=>removeCRM(userId,l.id),'Lead removed from CRM.')}])} style={s.remove}><Text style={s.removeText}>Remove from CRM</Text></Pressable>
      </View>)}
    <Text style={s.disclaimer}>Private account-scoped CRM. Removing a record does not delete its original discovery candidate. No outreach is sent automatically.</Text>
  </ScrollView>;
}
const s=StyleSheet.create({
 scroll:{flex:1,backgroundColor:'#090d18'},content:{padding:16,paddingBottom:32,gap:12},
 hero:{gap:7,paddingTop:7},eyebrow:{color:'#77e0bd',fontSize:10,fontWeight:'900',letterSpacing:1.2},title:{color:'#f7f8fc',fontSize:27,fontWeight:'900'},subtitle:{color:'#a8b1c5',fontSize:12,lineHeight:18},
 stats:{flexDirection:'row',gap:7},stat:{flex:1,backgroundColor:'#111a2b',borderWidth:1,borderColor:'#28364e',borderRadius:12,padding:10,alignItems:'center'},statN:{color:'#77e0bd',fontSize:20,fontWeight:'900'},statL:{color:'#9ba8bd',fontSize:10},
 sectionHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:9},sectionTitle:{color:'#f7f8fc',fontSize:16,fontWeight:'900'},muted:{color:'#8f9bb0',fontSize:10,lineHeight:16},link:{color:'#77e0bd',fontSize:11,fontWeight:'800'},
 candidate:{flexDirection:'row',alignItems:'center',gap:9,padding:12,backgroundColor:'#111a2b',borderWidth:1,borderColor:'#28364e',borderRadius:12},card:{backgroundColor:'#111a2b',borderWidth:1,borderColor:'#28364e',borderRadius:15,padding:13,gap:9},cardTop:{flexDirection:'row',alignItems:'center',gap:9},cardTitle:{color:'#f7f8fc',fontSize:13,fontWeight:'800'},score:{color:'#77e0bd',fontSize:12,fontWeight:'900'},
 add:{backgroundColor:'#77e0bd',paddingHorizontal:13,paddingVertical:9,borderRadius:9},addText:{color:'#08111d',fontSize:11,fontWeight:'900'},
 filters:{gap:7,paddingVertical:4},filter:{borderWidth:1,borderColor:'#33435e',borderRadius:20,paddingHorizontal:11,paddingVertical:7},filterActive:{backgroundColor:'#17332f',borderColor:'#77e0bd'},filterText:{color:'#9ba8bd',fontSize:10,fontWeight:'700'},filterTextActive:{color:'#9debd3'},
 stageWrap:{flexDirection:'row',flexWrap:'wrap',gap:6},stage:{borderWidth:1,borderColor:'#33435e',borderRadius:8,paddingHorizontal:8,paddingVertical:6},stageActive:{backgroundColor:'#17332f',borderColor:'#77e0bd'},stageText:{color:'#9ba8bd',fontSize:9},stageTextActive:{color:'#9debd3',fontWeight:'900'},
 row:{flexDirection:'row',alignItems:'center',gap:7,flexWrap:'wrap'},label:{color:'#a8b1c5',fontSize:10,fontWeight:'800'},priority:{paddingHorizontal:9,paddingVertical:6,borderRadius:8,backgroundColor:'#0b1220'},priorityActive:{backgroundColor:'#263a50'},priorityText:{color:'#c8d4e8',fontSize:10},
 input:{backgroundColor:'#0b1220',borderWidth:1,borderColor:'#2a3952',borderRadius:10,color:'#f7f8fc',paddingHorizontal:11,paddingVertical:10,fontSize:12},multiline:{minHeight:68,textAlignVertical:'top'},smallButton:{alignSelf:'flex-start',borderWidth:1,borderColor:'#43536d',borderRadius:8,paddingHorizontal:10,paddingVertical:7},smallButtonText:{color:'#c8d4e8',fontSize:10,fontWeight:'700'},
 activityBox:{backgroundColor:'#0b1220',padding:10,borderRadius:10,gap:8},activityItem:{borderLeftWidth:2,borderLeftColor:'#77e0bd',paddingLeft:8,gap:3},detail:{color:'#c2cada',fontSize:11,lineHeight:16},
 remove:{alignSelf:'flex-end',padding:7},removeText:{color:'#ff9e9e',fontSize:10,fontWeight:'800'},
 empty:{padding:17,alignItems:'center',gap:6,backgroundColor:'#111a2b',borderWidth:1,borderColor:'#28364e',borderRadius:12},error:{backgroundColor:'#351c27',borderWidth:1,borderColor:'#70404c',borderRadius:10,padding:11},errorText:{color:'#ffb1b1',fontSize:11},notice:{color:'#9debd3',fontSize:11},disclaimer:{color:'#78869d',fontSize:10,lineHeight:15}
});
