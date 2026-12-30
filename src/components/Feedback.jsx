import React,{createContext,useCallback,useContext,useEffect,useRef,useState} from 'react'

const Context=createContext(null)
export const useFeedback=()=>useContext(Context)

export function Loading({children}){
 return <span role="status" className="progress-label"><span aria-hidden="true"/>{children}</span>
}

function Question({question,finish}){
 const ref=useRef(null)
 useEffect(()=>{
  const dialog=ref.current
  dialog.showModal()
  dialog.querySelector('button').focus()
  return ()=>dialog.close()
 },[])
 const {title,body,accept,cancel,danger}=question
 return <dialog ref={ref} className="question" aria-labelledby="question-title" aria-describedby="question-body" onCancel={e=>{e.preventDefault();finish(false)}}>
  <div aria-hidden="true" className={'notice-mark '+(danger?'warning':'info')}>{danger?'!':'?'}</div>
  <h2 className="text-xl font-bold mt-3" id="question-title">{title}</h2>
  <div className="my-4 whitespace-pre-line break-words" id="question-body">{body}</div>
  <div className="flex flex-wrap gap-3">
   <button className="option px-3" onClick={()=>finish(false)}>{cancel}</button>
   <button className={'primary flex-1 '+(danger?'danger':'')} onClick={()=>finish(true)}>{accept}</button>
  </div>
 </dialog>
}

export function Feedback({children}){
 const [question,show]=useState(null),[ok,success]=useState(null),[problem,error]=useState(null)
 const pending=useRef(null)
 const ask=useCallback(options=>new Promise(resolve=>{
   if(pending.current)return resolve(false)
   pending.current=resolve
   show(options)
 }),[])
 function finish(result){
  const resolve=pending.current
  pending.current=null
  show(null)
  resolve?.(result)
 }
 useEffect(()=>()=>pending.current?.(false),[])
 useEffect(()=>{
  if(!ok)return
  const timer=setTimeout(()=>success(null),3000)
  return ()=>clearTimeout(timer)
 },[ok])
 return <Context.Provider value={{ask,ok,success:text=>success(text?{text}:null),error}}>
  {children}
  <div className="notices">
   {problem&&<div className="notice problem" role="alert"><b aria-hidden="true">!</b><span>{problem}</span>
    <button aria-label="Dismiss / បិទ" onClick={()=>error(null)}>×</button></div>}
   {ok&&<div className="notice" role="status"><b aria-hidden="true">✓</b><span>{ok.text}</span>
    <button aria-label="Dismiss / បិទ" onClick={()=>success(null)}>×</button></div>}
  </div>
  {question&&<Question question={question} finish={finish}/>}
 </Context.Provider>
}
