

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  chatContacts, chatConversations, chatStartConv,
  chatMessages, chatSendMessage, chatEditMessage,
  chatDeleteMessage, chatMarkRead, chatDeleteConv,getEmployees 
} from '../api';
import toast from 'react-hot-toast';
import {
  Send, Search, Hash, Paperclip, Image as ImgIcon, Trash2,
  Pencil, Check, CheckCheck, Reply, MoreVertical, Users,
  RefreshCw, Download, X, XCircle, ChevronLeft, Lock, MessageCircle,
} from 'lucide-react';

// ─── constants ────────────────────────────────────────────────────────────────
const ROLE_LABEL = { super_admin:'Super Admin', admin:'Admin', hr_head:'HR Head', employee:'Employee' };
const ROLE_COLOR = { super_admin:'#7c3aed', admin:'#2563eb', hr_head:'#0891b2', employee:'#059669' };
const FILE_ICONS = { pdf:'📄',doc:'📝',docx:'📝',xls:'📊',xlsx:'📊',ppt:'📑',pptx:'📑',zip:'🗜️',txt:'🗒️',mp4:'🎬',mp3:'🎵' };

// ─── helpers ──────────────────────────────────────────────────────────────────
const strId = id => String(id?._id || id || '');
const extOf = n  => (n||'').split('.').pop().toLowerCase();
const fSize = b  => b>1048576?`${(b/1048576).toFixed(1)} MB`:`${Math.round(b/1024)} KB`;
const fTime = d  => {
  if(!d) return '';
  const date=new Date(d),now=new Date(),diff=now-date;
  if(diff<60000)    return 'just now';
  if(diff<3600000)  return `${Math.floor(diff/60000)}m`;
  if(diff<86400000) return date.toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'});
  return date.toLocaleDateString('en-PK',{month:'short',day:'numeric'});
};
const fileIcon = n => FILE_ICONS[extOf(n)]||'📎';

function downloadB64(data,name,mime){
  const a=document.createElement('a');
  a.href=`data:${mime};base64,${data}`;a.download=name;a.click();
}

// ─── Avatar ───────────────────────────────────────────────────────────────────
function Avatar({name,src,size=36,role,userType}){
  const color=ROLE_COLOR[role]||(userType==='admin'?'#2563eb':'#059669');
  const init=(name||'U').trim().split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
  return src
    ?<img src={src} alt={name} style={{width:size,height:size,borderRadius:'50%',objectFit:'cover',flexShrink:0}}/>
    :<div style={{width:size,height:size,borderRadius:'50%',background:color,display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontWeight:700,fontSize:size*.36,flexShrink:0}}>{init}</div>;
}

// ─── Lightbox ─────────────────────────────────────────────────────────────────
function Lightbox({src,onClose}){
  useEffect(()=>{
    const fn=e=>{if(e.key==='Escape')onClose();};
    document.addEventListener('keydown',fn);
    return()=>document.removeEventListener('keydown',fn);
  },[onClose]);
  return(
    <div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.88)',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center'}}>
      <button onClick={onClose} style={{position:'absolute',top:16,right:16,background:'none',border:'none',color:'#fff',cursor:'pointer'}}><XCircle size={32}/></button>
      <img src={src} alt="" style={{maxWidth:'90vw',maxHeight:'90vh',borderRadius:8,objectFit:'contain'}} onClick={e=>e.stopPropagation()}/>
    </div>
  );
}

// ─── ContactItem ──────────────────────────────────────────────────────────────
function ContactItem({contact,active,onClick}){
  const label=contact.contactLabel||ROLE_LABEL[contact.role]||(contact.userType==='employee'?'Employee':'Admin');
  return(
    <div onClick={onClick} style={{display:'flex',alignItems:'center',gap:9,padding:'8px 12px',borderRadius:9,margin:'2px 6px',cursor:'pointer',background:active?'var(--primary-l,#eaf1fe)':'transparent',borderLeft:active?'3px solid var(--primary)':'3px solid transparent',transition:'background .12s'}}
      onMouseEnter={e=>{if(!active)e.currentTarget.style.background='var(--surface)';}}
      onMouseLeave={e=>{if(!active)e.currentTarget.style.background='transparent';}}>
      <Avatar name={contact.name} src={contact.profilePicture} role={contact.role} userType={contact.userType} size={34}/>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontWeight:700,fontSize:'0.8rem',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{contact.name}</div>
        <div style={{fontSize:'0.64rem',color:'var(--muted)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
          {label}{contact.department?` · ${contact.department}`:''}
        </div>
      </div>
    </div>
  );
}

// ─── ConvItem ─────────────────────────────────────────────────────────────────
function ConvItem({conv,active,myId,myType,onClick}){
  const other=conv.type==='direct'?conv.participants?.find(p=>!(p.userType===myType&&strId(p.userId)===myId)):null;
  const title=conv.type==='group'?conv.name:(other?.user?.name||'Unknown');
  const sub=conv.type==='group'?`${conv.participants?.length} members`:ROLE_LABEL[other?.user?.role]||(other?.userType==='employee'?'Employee':'Admin');
  const lastTxt=conv.lastMessage?.type==='image'?'📷 Image':conv.lastMessage?.type==='file'?`📎 ${conv.lastMessage?.text}`:conv.lastMessage?.text||'No messages yet';
  return(
    <div onClick={onClick} style={{display:'flex',alignItems:'center',gap:9,padding:'9px 12px',borderRadius:9,margin:'2px 6px',cursor:'pointer',background:active?'var(--primary-l,#eaf1fe)':'transparent',borderLeft:active?'3px solid var(--primary)':'3px solid transparent',transition:'background .12s'}}
      onMouseEnter={e=>{if(!active)e.currentTarget.style.background='var(--surface)';}}
      onMouseLeave={e=>{if(!active)e.currentTarget.style.background='transparent';}}>
      {conv.type==='group'
        ?<div style={{width:36,height:36,borderRadius:'50%',background:'#7c3aed',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Hash size={16} color="#fff"/></div>
        :<Avatar name={title} src={other?.user?.profilePicture} role={other?.user?.role} userType={other?.userType} size={36}/>}
      <div style={{flex:1,minWidth:0}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
          <span style={{fontWeight:700,fontSize:'0.8rem',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:118}}>{title}</span>
          <span style={{fontSize:'0.58rem',color:'var(--muted)',flexShrink:0,marginLeft:3}}>{fTime(conv.lastActivity)}</span>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:4}}>
          <span style={{fontSize:'0.67rem',color:'var(--muted)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1}}>{sub} · {lastTxt}</span>
          {conv.unreadCount>0&&<span style={{minWidth:16,height:16,borderRadius:8,background:'var(--primary)',color:'#fff',fontSize:'0.56rem',fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center',padding:'0 3px',flexShrink:0}}>{conv.unreadCount>99?'99+':conv.unreadCount}</span>}
        </div>
      </div>
    </div>
  );
}

// ─── Bubble ───────────────────────────────────────────────────────────────────
function Bubble({msg,isMe,isGroup,myId,onDelete,onEdit,onReply,onImgClick}){
  const [menu,setMenu]=useState(false);
  const [edit,setEdit]=useState(false);
  const [etxt,setEtxt]=useState(msg.text);
  const menuRef=useRef(null);

  useEffect(()=>{
    const fn=e=>{if(menuRef.current&&!menuRef.current.contains(e.target))setMenu(false);};
    document.addEventListener('mousedown',fn);
    return()=>document.removeEventListener('mousedown',fn);
  },[]);

  if(msg.deleted) return(
    <div style={{textAlign:isMe?'right':'left',margin:'3px 14px'}}>
      <span style={{fontSize:'0.67rem',color:'var(--muted)',fontStyle:'italic'}}>🚫 Message deleted</span>
    </div>
  );

  const readCnt=(msg.readBy||[]).filter(r=>strId(r.userId)!==myId).length;
  const saveEdit=()=>{if(!etxt.trim())return;onEdit(msg._id,etxt.trim());setEdit(false);};

  return(
    <div style={{display:'flex',flexDirection:isMe?'row-reverse':'row',alignItems:'flex-end',gap:6,margin:'4px 12px',position:'relative'}}>
      {!isMe&&<Avatar name={msg.sender?.name} src={msg.sender?.profilePicture} role={msg.sender?.role} userType={msg.senderType} size={26}/>}
      <div style={{maxWidth:'70%'}}>
        {isGroup&&!isMe&&(
          <div style={{fontSize:'0.62rem',fontWeight:700,marginBottom:2,marginLeft:4,color:ROLE_COLOR[msg.sender?.role]||'#059669'}}>
            {msg.sender?.name} · {ROLE_LABEL[msg.sender?.role]||'Employee'}
          </div>
        )}
        {/* Reply snippet */}
        {msg.replyTo&&(
          <div style={{background:'rgba(0,0,0,.06)',borderLeft:'3px solid var(--primary)',borderRadius:6,padding:'3px 8px',marginBottom:3,fontSize:'0.66rem',color:'var(--muted)'}}>
            <div style={{fontWeight:700}}>{msg.replyTo.sender?.name||'Unknown'}</div>
            <div style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
              {msg.replyTo.type==='image'?'📷 Image':msg.replyTo.type==='file'?`📎 ${msg.replyTo.attachment?.originalName}`:msg.replyTo.text}
            </div>
          </div>
        )}
        <div style={{position:'relative'}}>
          <div style={{
            padding:msg.type==='image'?'4px':'8px 12px',
            borderRadius:isMe?'14px 14px 4px 14px':'14px 14px 14px 4px',
            background:isMe?'var(--primary)':'var(--surface)',
            color:isMe?'#fff':'var(--text)',
            fontSize:'0.8rem',lineHeight:1.5,wordBreak:'break-word',
            boxShadow:'0 1px 3px rgba(0,0,0,.07)',
          }}>
            {edit?(
              <div style={{display:'flex',gap:5,alignItems:'center'}}>
                <input autoFocus value={etxt} onChange={e=>setEtxt(e.target.value)}
                  onKeyDown={e=>{if(e.key==='Enter')saveEdit();if(e.key==='Escape')setEdit(false);}}
                  style={{flex:1,border:'none',background:'rgba(255,255,255,.2)',color:'inherit',borderRadius:5,padding:'3px 7px',fontSize:'0.79rem',outline:'none'}}/>
                <button onClick={saveEdit} style={{background:'none',border:'none',cursor:'pointer',color:'inherit'}}><Check size={13}/></button>
                <button onClick={()=>setEdit(false)} style={{background:'none',border:'none',cursor:'pointer',color:'inherit'}}><X size={13}/></button>
              </div>
            ):msg.type==='image'?(
              <img src={`data:${msg.attachment.mimeType};base64,${msg.attachment.data}`} alt={msg.attachment.originalName}
                style={{maxWidth:240,maxHeight:180,borderRadius:9,cursor:'pointer',display:'block'}}
                onClick={()=>onImgClick(`data:${msg.attachment.mimeType};base64,${msg.attachment.data}`)}/>
            ):msg.type==='file'?(
              <div onClick={()=>downloadB64(msg.attachment.data,msg.attachment.originalName,msg.attachment.mimeType)}
                style={{display:'flex',alignItems:'center',gap:9,cursor:'pointer',minWidth:165}}>
                <span style={{fontSize:22}}>{fileIcon(msg.attachment.originalName)}</span>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontWeight:700,fontSize:'0.74rem',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{msg.attachment.originalName}</div>
                  <div style={{fontSize:'0.61rem',opacity:.7}}>{fSize(msg.attachment.size)} · click to download</div>
                </div>
                <Download size={13} style={{opacity:.6,flexShrink:0}}/>
              </div>
            ):(
              <span style={{whiteSpace:'pre-wrap'}}>{msg.text}</span>
            )}
          </div>
          {/* 3-dot menu */}
          <div ref={menuRef} style={{position:'absolute',top:-4,[isMe?'left':'right']:-27}}>
            <button onClick={()=>setMenu(m=>!m)} style={{background:'none',border:'none',cursor:'pointer',opacity:.45,padding:2,borderRadius:4,lineHeight:1}}><MoreVertical size={13}/></button>
            {menu&&(
              <div style={{position:'absolute',top:20,[isMe?'left':'right']:0,background:'#fff',border:'1px solid var(--border)',borderRadius:9,boxShadow:'0 5px 18px rgba(0,0,0,.12)',zIndex:50,minWidth:155,padding:4}}>
                <MI icon={<Reply size={12}/>}   label="Reply"                onClick={()=>{onReply(msg);setMenu(false);}}/>
                {isMe&&msg.type==='text'&&<MI icon={<Pencil size={12}/>} label="Edit" onClick={()=>{setEdit(true);setEtxt(msg.text);setMenu(false);}}/>}
                {isMe&&<MI icon={<Trash2 size={12}/>} label="Delete for everyone" danger onClick={()=>{onDelete(msg._id,'everyone');setMenu(false);}}/>}
                <MI icon={<XCircle size={12}/>} label="Delete for me"       onClick={()=>{onDelete(msg._id,'me');setMenu(false);}}/>
              </div>
            )}
          </div>
        </div>
        <div style={{fontSize:'0.57rem',color:'var(--muted)',textAlign:isMe?'right':'left',marginTop:2,paddingInline:4,display:'flex',justifyContent:isMe?'flex-end':'flex-start',gap:4,alignItems:'center'}}>
          {msg.edited&&<span style={{fontStyle:'italic'}}>edited</span>}
          <span>{fTime(msg.createdAt)}</span>
          {isMe&&(readCnt>0?<CheckCheck size={10} color="var(--primary)"/>:<Check size={10}/>)}
        </div>
      </div>
    </div>
  );
}

function MI({icon,label,onClick,danger}){
  return(
    <button onClick={onClick} style={{display:'flex',alignItems:'center',gap:7,width:'100%',background:'none',border:'none',padding:'6px 11px',cursor:'pointer',fontSize:'0.74rem',color:danger?'var(--danger,#dc3a4e)':'var(--text)',textAlign:'left',borderRadius:6}}
      onMouseEnter={e=>e.currentTarget.style.background='var(--surface)'}
      onMouseLeave={e=>e.currentTarget.style.background='none'}>
      {icon}{label}
    </button>
  );
}

// ─── InputBar ─────────────────────────────────────────────────────────────────
function InputBar({onSend,replyTo,onCancelReply}){
  const [text,setText]=useState('');
  const [sending,setSend]=useState(false);
  const textRef=useRef(null);
  const fileRef=useRef(null);
  const imgRef=useRef(null);

  useEffect(()=>{if(replyTo)textRef.current?.focus();},[replyTo]);

  const send=async payload=>{
    if(sending)return;
    setSend(true);
    await onSend(payload);
    setText('');
    if(textRef.current)textRef.current.style.height='auto';
    setSend(false);
  };

  const sendText=()=>{if(text.trim())send({type:'text',text:text.trim()});};

  const handleFile=async e=>{
    const file=e.target.files?.[0];if(!file)return;e.target.value='';
    if(file.size>6*1024*1024){toast.error('File too large (max 6 MB)');return;}
    const reader=new FileReader();
    reader.onload=()=>{
      const base64=reader.result.split(',')[1];
      const type=file.type.startsWith('image/')?'image':'file';
      send({type,text:type==='file'?file.name:'',attachment:{originalName:file.name,mimeType:file.type,size:file.size,data:base64}});
    };
    reader.readAsDataURL(file);
  };

  return(
    <div style={{borderTop:'1px solid var(--border)',background:'#fff',flexShrink:0}}>
      {replyTo&&(
        <div style={{display:'flex',alignItems:'center',gap:7,padding:'5px 12px',background:'var(--surface)',borderBottom:'1px solid var(--border)'}}>
          <Reply size={12} color="var(--primary)"/>
          <div style={{flex:1,fontSize:'0.69rem'}}>
            <span style={{fontWeight:700,color:'var(--primary)'}}>{replyTo.sender?.name}</span>
            <span style={{color:'var(--muted)',marginLeft:5}}>
              {replyTo.type==='image'?'📷 Image':replyTo.type==='file'?`📎 ${replyTo.attachment?.originalName}`:replyTo.text?.slice(0,60)}
            </span>
          </div>
          <button onClick={onCancelReply} style={{background:'none',border:'none',cursor:'pointer',color:'var(--muted)'}}><X size={13}/></button>
        </div>
      )}
      <div style={{display:'flex',gap:6,padding:'9px 11px',alignItems:'flex-end'}}>
        <input ref={fileRef} type="file" style={{display:'none'}} accept="*/*" onChange={handleFile}/>
        <input ref={imgRef}  type="file" style={{display:'none'}} accept="image/*" onChange={handleFile}/>
        <button onClick={()=>fileRef.current?.click()} title="Attach file"  style={{background:'none',border:'none',cursor:'pointer',color:'var(--muted)',padding:5,borderRadius:7,flexShrink:0}}><Paperclip size={17}/></button>
        <button onClick={()=>imgRef.current?.click()}  title="Send image"   style={{background:'none',border:'none',cursor:'pointer',color:'var(--muted)',padding:5,borderRadius:7,flexShrink:0}}><ImgIcon size={17}/></button>
        <textarea
          ref={textRef} rows={1} value={text}
          onChange={e=>{setText(e.target.value);e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,110)+'px';}}
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendText();}}}
          placeholder="Type a message… (Enter to send, Shift+Enter for newline)"
          style={{flex:1,resize:'none',border:'1px solid var(--border)',borderRadius:9,padding:'8px 11px',fontSize:'0.8rem',fontFamily:'inherit',lineHeight:1.4,outline:'none',background:'var(--surface)',color:'var(--text)',transition:'border .12s',maxHeight:110,overflowY:'auto'}}
          onFocus={e=>e.target.style.borderColor='var(--primary)'}
          onBlur={e=>e.target.style.borderColor='var(--border)'}
        />
        <button onClick={sendText} disabled={!text.trim()||sending}
          style={{width:38,height:38,borderRadius:9,border:'none',flexShrink:0,background:text.trim()&&!sending?'var(--primary)':'var(--border)',cursor:text.trim()&&!sending?'pointer':'default',display:'flex',alignItems:'center',justifyContent:'center'}}>
          <Send size={15} color={text.trim()&&!sending?'#fff':'var(--muted)'}/>
        </button>
      </div>
    </div>
  );
}

// ─── ChatPage (main) ──────────────────────────────────────────────────────────
export default function ChatPage(){
  const {user,userType}=useAuth();
  const [contacts,  setContacts] =useState({employees:[],admins:[]});
  const [convs,     setConvs]    =useState([]);
  const [activeConv,setActive]   =useState(null);
  const [messages,  setMsgs]     =useState([]);
  const [panel,     setPanel]    =useState('contacts');  // 'contacts' | 'convs'
  const [contactTab,setCTab]     =useState('all');       // 'all' | 'employees' | 'admins'
  const [search,    setSearch]   =useState('');
  const [convSearch,setCS]       =useState('');
  const [replyTo,   setReplyTo]  =useState(null);
  const [lightbox,  setLightbox] =useState(null);
  const [loadingC,  setLC]       =useState(true);
  const [loadingM,  setLM]       =useState(false);
  const [showSide,  setShowSide] =useState(true);
  const bottomRef=useRef(null);
  const pollRef  =useRef(null);

  const myId=strId(user?._id);
  const isMe=p=>p.userType===userType&&strId(p.userId)===myId;

  // loaders
  const loadContacts=useCallback(async()=>{
    try{const r=await chatContacts();setContacts(r.data.data||{});}catch{}
  },[]);

  const loadConvs=useCallback(async(silent=false)=>{
    if(!silent)setLC(true);
    try{const r=await chatConversations();setConvs(r.data.data||[]);}catch{}
    if(!silent)setLC(false);
  },[]);

  const loadMsgs=useCallback(async(convId,silent=false)=>{
    if(!silent)setLM(true);
    try{
      const r=await chatMessages(convId);
      setMsgs(r.data.data||[]);
      await chatMarkRead(convId);
      setConvs(prev=>prev.map(c=>c._id===convId?{...c,unreadCount:0}:c));
    }catch{}
    if(!silent)setLM(false);
  },[]);

  useEffect(()=>{loadContacts();loadConvs();},[loadContacts,loadConvs]);
  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:'smooth'});},[messages]);

  // polling
  useEffect(()=>{
    clearInterval(pollRef.current);
    pollRef.current=activeConv
      ?setInterval(async()=>{await loadMsgs(activeConv._id,true);loadConvs(true);},5000)
      :setInterval(()=>loadConvs(true),15000);
    return()=>clearInterval(pollRef.current);
  },[activeConv,loadMsgs,loadConvs]);

  // click a contact → find/create direct conv
  const openContact=async contact=>{
    try{
      const r=await chatStartConv({type:'direct',targetId:strId(contact._id),targetType:contact.userType});
      const conv=r.data.data;
      setConvs(prev=>[conv,...prev.filter(c=>c._id!==conv._id)]);
      setActive(conv);setReplyTo(null);setShowSide(false);
      await loadMsgs(conv._id);
    }catch(e){toast.error(e.response?.data?.message||'Could not open chat');}
  };

  const openConv=async conv=>{
    setActive(conv);setReplyTo(null);setShowSide(false);
    await loadMsgs(conv._id);
  };

  const sendMessage=async payload=>{
    if(!activeConv)return;
    try{
      const r=await chatSendMessage(activeConv._id,{...payload,replyTo:replyTo?._id||null});
      setMsgs(prev=>[...prev,r.data.data]);
      const preview=payload.type==='text'?payload.text:payload.type==='image'?'📷 Image':`📎 ${payload.attachment?.originalName}`;
      setConvs(prev=>prev.map(c=>c._id===activeConv._id?{...c,lastMessage:{text:preview,sentAt:new Date(),type:payload.type},lastActivity:new Date()}:c));
      setReplyTo(null);
    }catch(e){toast.error(e.response?.data?.message||'Send failed');}
  };

  const editMsg=async(id,text)=>{
    try{const r=await chatEditMessage(id,{text});setMsgs(prev=>prev.map(m=>m._id===id?{...m,...r.data.data}:m));}
    catch{toast.error('Edit failed');}
  };

  const deleteMsg=async(id,scope)=>{
    try{
      await chatDeleteMessage(id,scope);
      if(scope==='everyone')setMsgs(prev=>prev.map(m=>m._id===id?{...m,deleted:true,text:''}:m));
      else setMsgs(prev=>prev.filter(m=>m._id!==id));
    }catch{toast.error('Delete failed');}
  };

  const hideConv=async id=>{
    if(!window.confirm('Hide this conversation?'))return;
    try{
      await chatDeleteConv(id);
      if(activeConv?._id===id){setActive(null);setMsgs([]);}
      setConvs(prev=>prev.filter(c=>c._id!==id));
    }catch{toast.error('Failed');}
  };

  // derived
  const allContacts=[
    ...(contacts.admins   ||[]).map(a=>({...a,userType:'admin',   _g:'admins'})),
    ...(contacts.employees||[]).map(e=>({...e,userType:'employee',_g:'employees'})),
  ];
  const filteredContacts=allContacts.filter(c=>{
    const q=search.toLowerCase();
    if(q&&!(c.name?.toLowerCase().includes(q)||c.email?.toLowerCase().includes(q)||c.department?.toLowerCase().includes(q)))return false;
    if(contactTab==='employees')return c._g==='employees';
    if(contactTab==='admins')   return c._g==='admins';
    return true;
  });
  const filteredConvs=convs.filter(c=>{
    if(!convSearch)return true;
    const q=convSearch.toLowerCase();
    return c.name?.toLowerCase().includes(q)||c.participants?.some(p=>p.user?.name?.toLowerCase().includes(q));
  });

  const getTitle=conv=>{
    if(!conv)return '';
    if(conv.type==='group')return conv.name;
    const o=conv.participants?.find(p=>!isMe(p));return o?.user?.name||'Chat';
  };
  const getSub=conv=>{
    if(!conv)return '';
    if(conv.type==='group')return `${conv.participants?.length} members · Group`;
    const o=conv.participants?.find(p=>!isMe(p));
    return[ROLE_LABEL[o?.user?.role]||(o?.userType==='employee'?'Employee':'Admin'),o?.user?.department].filter(Boolean).join(' · ');
  };
  const getOther=conv=>conv?.participants?.find(p=>!isMe(p));

  const hasEmp =(contacts.employees||[]).length>0;
  const hasAdm =(contacts.admins||[]).length>0;
  const totalUnread=convs.reduce((s,c)=>s+(c.unreadCount||0),0);

  return(
    <div style={{height:'calc(100vh - 76px)',display:'flex',borderRadius:14,border:'1px solid var(--border)',overflow:'hidden',background:'#fff'}}>

      {/* ══ LEFT PANEL ══════════════════════════════════════════════════════ */}
      <div style={{width:285,flexShrink:0,borderRight:'1px solid var(--border)',display:(showSide||window.innerWidth>700)?'flex':'none',flexDirection:'column',overflow:'hidden'}}>

        {/* Panel toggle + search */}
        <div style={{padding:'12px 12px 8px',borderBottom:'1px solid var(--border)',flexShrink:0}}>
          <div style={{display:'flex',gap:5,marginBottom:8}}>
            <button onClick={()=>setPanel('contacts')} className={`btn btn-sm ${panel==='contacts'?'btn-p':'btn-s'}`} style={{flex:1,fontSize:'0.71rem'}}>
              <Users size={11}/> Contacts
            </button>
            <button onClick={()=>setPanel('convs')} className={`btn btn-sm ${panel==='convs'?'btn-p':'btn-s'}`} style={{flex:1,fontSize:'0.71rem',position:'relative'}}>
              <MessageCircle size={11}/> Chats
              {totalUnread>0&&<span style={{position:'absolute',top:-5,right:-5,minWidth:16,height:16,borderRadius:8,background:'var(--danger,#dc3a4e)',color:'#fff',fontSize:'0.54rem',fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center',padding:'0 3px'}}>{totalUnread>99?'99+':totalUnread}</span>}
            </button>
            <button onClick={()=>loadConvs()} title="Refresh" style={{background:'none',border:'1px solid var(--border)',borderRadius:7,width:30,height:30,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
              <RefreshCw size={12} color="var(--muted)"/>
            </button>
          </div>

          <div style={{position:'relative'}}>
            <Search size={12} style={{position:'absolute',left:8,top:'50%',transform:'translateY(-50%)',color:'var(--muted)'}}/>
            {panel==='contacts'
              ?<input className="fc" style={{paddingLeft:26,fontSize:'0.73rem',padding:'6px 8px 6px 26px'}} placeholder="Search contacts…" value={search} onChange={e=>setSearch(e.target.value)}/>
              :<input className="fc" style={{paddingLeft:26,fontSize:'0.73rem',padding:'6px 8px 6px 26px'}} placeholder="Search chats…"    value={convSearch} onChange={e=>setCS(e.target.value)}/>
            }
          </div>

          {/* Contact sub-tabs */}
          {panel==='contacts'&&(hasEmp||hasAdm)&&(
            <div style={{display:'flex',gap:4,marginTop:6}}>
              <button onClick={()=>setCTab('all')}       className={`btn btn-sm ${contactTab==='all'?'btn-p':'btn-s'}`}       style={{flex:1,fontSize:'0.63rem',padding:'3px'}}>All</button>
              {hasEmp&&<button onClick={()=>setCTab('employees')} className={`btn btn-sm ${contactTab==='employees'?'btn-p':'btn-s'}`} style={{flex:1,fontSize:'0.63rem',padding:'3px'}}>Employees</button>}
              {hasAdm&&<button onClick={()=>setCTab('admins')}    className={`btn btn-sm ${contactTab==='admins'?'btn-p':'btn-s'}`}    style={{flex:1,fontSize:'0.63rem',padding:'3px'}}>HR/Admin</button>}
            </div>
          )}
        </div>

        {/* Contacts */}
        {panel==='contacts'&&(
          <div style={{flex:1,overflowY:'auto'}}>
            <div style={{margin:'5px 10px 4px',padding:'4px 8px',background:'var(--surface)',borderRadius:6,display:'flex',alignItems:'center',gap:5}}>
              <Lock size={9} color="var(--muted)"/>
              <span style={{fontSize:'0.6rem',color:'var(--muted)'}}>
                {userType==='employee'?'Message all employees & HR Heads'
                  :userType==='admin'&&user?.role==='hr_head'?'HR can message everyone'
                  :'Admins can only message HR Heads'}
              </span>
            </div>
            {filteredContacts.length===0
              ?<div style={{textAlign:'center',padding:'22px 14px',color:'var(--muted)',fontSize:'0.74rem'}}>No contacts found</div>
              :filteredContacts.map(c=>(
                <ContactItem
                  key={`${c.userType}:${strId(c._id)}`}
                  contact={c}
                  active={activeConv?.type==='direct'&&activeConv?.participants?.some(p=>!isMe(p)&&strId(p.userId)===strId(c._id)&&p.userType===c.userType)}
                  onClick={()=>openContact(c)}
                />
              ))
            }
          </div>
        )}

        {/* Conversations */}
        {panel==='convs'&&(
          <div style={{flex:1,overflowY:'auto'}}>
            {loadingC
              ?<div style={{display:'flex',justifyContent:'center',padding:26}}><span className="sp sp-d" style={{width:21,height:21,borderWidth:2}}/></div>
              :filteredConvs.length===0
              ?<div style={{textAlign:'center',padding:'22px 14px',color:'var(--muted)',fontSize:'0.74rem'}}>No conversations yet.<br/>Click a contact to start chatting.</div>
              :filteredConvs.map(conv=>(
                <div key={conv._id} style={{position:'relative'}} className="__ch-wrap">
                  <ConvItem conv={conv} active={activeConv?._id===conv._id} myId={myId} myType={userType} onClick={()=>openConv(conv)}/>
                  <button onClick={e=>{e.stopPropagation();hideConv(conv._id);}} className="__ch-del" title="Hide"
                    style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',opacity:0,transition:'opacity .15s',padding:3,borderRadius:4}}>
                    <Trash2 size={11} color="var(--muted)"/>
                  </button>
                </div>
              ))
            }
          </div>
        )}
      </div>

      {/* ══ CHAT AREA ═══════════════════════════════════════════════════════ */}
      <div style={{flex:1,display:(showSide&&window.innerWidth<=700)?'none':'flex',flexDirection:'column',overflow:'hidden'}}>
        {!activeConv?(
          <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',color:'var(--muted)',gap:10}}>
            <MessageCircle size={52} style={{opacity:.1}}/>
            <div style={{fontWeight:800,fontSize:'1.05rem',color:'var(--text)'}}>Select a conversation</div>
            <div style={{fontSize:'0.76rem',textAlign:'center',maxWidth:220,color:'var(--muted)'}}>
              Pick a contact to start chatting, or switch to Chats to continue a conversation.
            </div>
          </div>
        ):(
          <>
            {/* Header */}
            <div style={{padding:'10px 14px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',gap:9,flexShrink:0,background:'#fff'}}>
              <button onClick={()=>setShowSide(true)} style={{background:'none',border:'none',cursor:'pointer',padding:3,borderRadius:5}}><ChevronLeft size={17} color="var(--muted)"/></button>
              {activeConv.type==='group'
                ?<div style={{width:34,height:34,borderRadius:'50%',background:'#7c3aed',display:'flex',alignItems:'center',justifyContent:'center'}}><Hash size={15} color="#fff"/></div>
                :(()=>{const o=getOther(activeConv);return<Avatar name={o?.user?.name} src={o?.user?.profilePicture} role={o?.user?.role} userType={o?.userType} size={34}/>;})()
              }
              <div style={{flex:1}}>
                <div style={{fontWeight:800,fontSize:'0.88rem'}}>{getTitle(activeConv)}</div>
                <div style={{fontSize:'0.65rem',color:'var(--muted)'}}>{getSub(activeConv)}</div>
              </div>
              <button onClick={()=>loadMsgs(activeConv._id)} title="Refresh" style={{background:'none',border:'none',cursor:'pointer',padding:5}}><RefreshCw size={13} color="var(--muted)"/></button>
            </div>

            {/* Messages */}
            <div style={{flex:1,overflowY:'auto',padding:'10px 0',display:'flex',flexDirection:'column'}}>
              {loadingM
                ?<div style={{display:'flex',justifyContent:'center',padding:36}}><span className="sp sp-d" style={{width:24,height:24,borderWidth:2}}/></div>
                :messages.length===0
                ?<div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',color:'var(--muted)',fontSize:'0.77rem'}}>No messages yet — say hello! 👋</div>
                :messages.map(msg=>(
                  <Bubble key={msg._id} msg={msg}
                    isMe={strId(msg.senderId)===myId}
                    isGroup={activeConv.type==='group'}
                    myId={myId}
                    onDelete={deleteMsg} onEdit={editMsg}
                    onReply={m=>setReplyTo(m)}
                    onImgClick={src=>setLightbox(src)}
                  />
                ))
              }
              <div ref={bottomRef}/>
            </div>

            <InputBar onSend={sendMessage} replyTo={replyTo} onCancelReply={()=>setReplyTo(null)}/>
          </>
        )}
      </div>

      {lightbox&&<Lightbox src={lightbox} onClose={()=>setLightbox(null)}/>}
      <style>{`.__ch-wrap:hover .__ch-del{opacity:1!important;}`}</style>
    </div>
  );
}
