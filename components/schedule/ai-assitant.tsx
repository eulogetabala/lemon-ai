
"use client"
import * as React from "react"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import { Repeat, Minus, Plus, PenTool } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Textarea } from "@/components/ui/textarea"
import { Spinner } from "../ui/spinner"
import { useUser } from "@clerk/nextjs"
import { canUseAI as planAllowsAI, resolvePlanFromMetadata } from "@/lib/plan-limits"
import Link from "next/link"
import { CONGO_SECTORS, CONTENT_LANGUAGES, SECTOR_TEMPLATES } from "@/lib/congo-ai-context"

// Business profile, remembered on this device.
const PROFILE_KEY = "kp-ai-profile"
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
let memoryProfile = "|french" // used when the browser refuses storage
const readProfile = () => {
  try {
    return localStorage.getItem(PROFILE_KEY) ?? memoryProfile
  } catch {
    return memoryProfile
  }
}
const saveProfile = (value: string) => {
  memoryProfile = value
  try {
    localStorage.setItem(PROFILE_KEY, value)
  } catch {}
  listeners.forEach((listener) => listener())
}
const SELECT_CLASS = "h-9 w-full rounded-lg border border-border bg-background px-2 text-sm"

const QUICK_ACTIONS = [
  { icon: Repeat, label: "Reformuler", action: "rephrase" },
  { icon: Minus, label: "Raccourcir", action: "shorten" },
  { icon: Plus, label: "Développer", action: "expand" },
]

interface AIAssistantProps {
  onGenerate?: (content:string) => void
  className?: string
  content?: string 
  channelId?: string
}

export function AIAssistant({ className, content, channelId, onGenerate }: AIAssistantProps) {
  const [prompt, setPrompt] = React.useState("")
  const { user, isLoaded } = useUser()
  const planId = resolvePlanFromMetadata(user?.publicMetadata as any)
  const canUseAI = planAllowsAI(planId)
  const isLoading = !isLoaded
  const [sector, language] = React.useSyncExternalStore(subscribe, readProfile, () => "|french").split("|")

  const generateMutation = useMutation({
    mutationFn: async ({ action, promptText }: { action: string; promptText?: string }) => {
      const res = await fetch("/api/post/generate-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          prompt: promptText,
          content,
          channelId,
          sector,
          language,
        }),
      })
      if (!res.ok) {
        throw new Error((await res.json().catch(() => null))?.error || "Échec de la génération.")
      }
      return res.json()
    },
    onSuccess: (data) => {
      // setGeneratedContent(data.content)
      onGenerate?.(data.content)
      setPrompt("")
    },
    onError: (error: unknown) => {
      console.error("Generation error:", error)
      const message = error instanceof Error ? error.message : "Échec de la génération. Veuillez réessayer."
      toast.error(message)
    },
  })

  const handleQuickAction = (action: string) => {
    generateMutation.mutate({
      action
    })
  }

  const handleGenerate = () => {
    if (prompt.trim()) {
      generateMutation.mutate({
        action: "generate",
        promptText: prompt.trim()
      })
    }
  }

  return (
    <div
      className={cn(
        "flex flex-col h-full rounded-lg border border-border bg-background p-4",
        className
      )}
    >

      {!canUseAI && !isLoading && (
         <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3
           text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="text-sm font-medium">La génération IA nécessite une mise à niveau</p>
            <p className="mt-1 text-sm text-amber-800/80 dark:text-amber-200/80">
              <Link href="/billing" className="underline underline-offset-4">
                Passez
              </Link>{" "}
              à Pro ou Premium pour générer du contenu avec l'IA.
            </p>
          </div>
      )}
      
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 ">
          <PenTool className="h-4 w-4 text-[#FF5722]" />
          <span className="text-sm font-bold text-slate-900">
            Assistant de rédaction KORAPULSE
          </span>
        </div>
      </div>

      <p className="mb-3 text-sm font-medium">
        Comment puis-je vous aider avec cette publication ?
      </p>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <select aria-label="Votre activité" className={SELECT_CLASS} value={sector} onChange={(e) => saveProfile(`${e.target.value}|${language}`)}>
          <option value="">Votre activité</option>
          {CONGO_SECTORS.map((s) => (
            <option key={s.id} value={s.id}>{s.emoji} {s.label}</option>
          ))}
        </select>
        <select aria-label="Langue" className={SELECT_CLASS} value={language} onChange={(e) => saveProfile(`${sector}|${e.target.value}`)}>
          {CONTENT_LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>{l.label}</option>
          ))}
        </select>
      </div>
      {(language === "lingala" || language === "kituba") && (
        <p className="mb-3 text-xs text-muted-foreground">Relisez avant de publier : l’IA maîtrise moins bien cette langue.</p>
      )}
      {SECTOR_TEMPLATES[sector] && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {SECTOR_TEMPLATES[sector].map((template) => (
            <button
              key={template.title}
              type="button"
              disabled={!canUseAI || generateMutation.isPending}
              onClick={() => generateMutation.mutate({ action: "generate", promptText: template.prompt })}
              className="rounded-full border border-border px-3 py-1 text-xs font-medium hover:border-[#FF5722] disabled:opacity-50"
            >
              {template.title}
            </button>
          ))}
        </div>
      )}

      {/* Textarea for custom prompt */}
      <div className="flex flex-col gap-2">
        <Textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ex. : Promouvoir mon cours de photographie pour obtenir de nouvelles inscriptions. Les inscriptions ferment dans 3 jours."
          className="w-full min-h-[130px] resize-none"
          disabled={!canUseAI}
        />

        <Button
          size="lg"
          onClick={handleGenerate}
          disabled={!prompt.trim() || generateMutation.isPending || !canUseAI}
          className="w-full gap-2 bg-[#FF5722] hover:bg-[#F4511E] text-white font-bold"
        >
          {generateMutation.isPending && generateMutation.variables?.action === "generate" ? (
            <Spinner />
          ) : (
            <PenTool className="h-4 w-4" />
          )}
          Générer
        </Button>
      </div>

      {content && content.trim() && (
        <div className="mt-4">
          <p className="mb-2 text-xs text-muted-foreground">Actions rapides :</p>
          <div className="flex flex-col gap-2">
            {QUICK_ACTIONS.map(({ icon: Icon, label, action }) => (
              <Button
                key={action}
                variant="outline"
                className="justify-start gap-2 text-sm font-normal h-9"
                onClick={() => handleQuickAction(action)}
                disabled={generateMutation.isPending || !canUseAI}
              >
                {generateMutation.isPending && generateMutation.variables?.action === action ? (
                  <Spinner className="h-4 w-4 text-[#FF5722]" />
                ) : (
                  <Icon className="h-4 w-4 text-[#FF5722]" />
                )}
                {label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <p className="mt-auto pt-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          Astuce : ajoutez du contexte pour de meilleurs résultats
        </span>
      </p>
    </div>
  )
}
