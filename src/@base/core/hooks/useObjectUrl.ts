import { useEffect, useState } from 'react'

// Data URL for a picked file. It loads asynchronously and needs no revoking, so it stays valid
// under React Strict Mode, which runs effects twice in development
export function useObjectUrl(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!file) return
    let active = true
    const reader = new FileReader()
    reader.onload = () => {
      if (active) setUrl(reader.result as string)
    }
    reader.readAsDataURL(file)
    return () => {
      active = false
      reader.abort()
    }
  }, [file])

  return file ? url : null
}
