'use client'
import Button from '@/components/Button'
export default function Dashboard(){
  const send=()=>fetch(
    '/api/chat?filter=new',
    {method:'POST'}
  )
  return <Button onClick={send}/>
}
