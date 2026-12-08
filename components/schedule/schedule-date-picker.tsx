"use client"

import * as React from "react"
import { CalendarDays, ChevronDown, Clock, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { format, startOfDay, addMinutes, isSameDay, isBefore } from "date-fns"
import { fr } from "date-fns/locale"

interface ScheduleDatePickerProps {
  date: Date | undefined
  setDate: (date: Date | undefined) => void
  time: string
  setTime: (time: string) => void
  className?: string
  align?: "start" | "center" | "end"
  renderButton?: (isDatePassed: boolean, isTimeNotAvailable: boolean) => React.ReactNode
}

/**
 * Parse both "HH:mm" (24h) and legacy "h:mm a" (12h) strings into hours/minutes.
 */
export function parseScheduleTime(timeStr: string): { hours: number; minutes: number } | null {
  const trimmed = timeStr.trim()
  if (!trimmed) return null

  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed)
  if (match24) {
    const hours = Number(match24[1])
    const minutes = Number(match24[2])
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return { hours, minutes }
    }
    return null
  }

  const match12 = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(trimmed)
  if (match12) {
    const rawHour = Number(match12[1])
    const minutes = Number(match12[2])
    const meridiem = match12[3].toUpperCase()
    if (rawHour < 1 || rawHour > 12 || minutes < 0 || minutes > 59) return null
    const hours =
      meridiem === "PM" && rawHour !== 12
        ? rawHour + 12
        : meridiem === "AM" && rawHour === 12
          ? 0
          : rawHour
    return { hours, minutes }
  }

  return null
}

export function formatTime24(timeStr: string): string {
  const parsed = parseScheduleTime(timeStr)
  if (!parsed) return ""
  return `${String(parsed.hours).padStart(2, "0")}:${String(parsed.minutes).padStart(2, "0")}`
}

const generateTimeOptions = () => {
  const options: string[] = []
  const baseDate = startOfDay(new Date())
  for (let i = 0; i < 24 * 4; i++) {
    options.push(format(addMinutes(baseDate, i * 15), "HH:mm"))
  }
  return options
}

const timeOptions = generateTimeOptions()

export function ScheduleDatePicker({
  date,
  setDate,
  time,
  setTime,
  className,
  align = "end",
  renderButton
}: ScheduleDatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const today = React.useMemo(() => startOfDay(new Date()), [])

  const normalizedTime = React.useMemo(() => formatTime24(time), [time])

  const availableTimeOptions = React.useMemo(() => {
    if (!date || !isSameDay(date, new Date())) return timeOptions
    const now = new Date()
    return timeOptions.filter((slot) => {
      const parsed = parseScheduleTime(slot)
      if (!parsed) return false
      const candidate = new Date(date)
      candidate.setHours(parsed.hours, parsed.minutes, 0, 0)
      return !isBefore(candidate, now)
    })
  }, [date])

  React.useEffect(() => {
    if (!time && availableTimeOptions.length > 0) {
      setTime(availableTimeOptions[0])
    }
  }, [availableTimeOptions, setTime, time])

  const isDatePassed = React.useMemo(() => {
    if (!date) return false
    return isBefore(startOfDay(date), startOfDay(new Date()))
  }, [date])

  const isTimeNotAvailable = React.useMemo(() => {
    if (!normalizedTime) return true
    if (!date) return false
    const parsed = parseScheduleTime(normalizedTime)
    if (!parsed) return true
    if (!isSameDay(date, new Date())) return false
    const candidate = new Date(date)
    candidate.setHours(parsed.hours, parsed.minutes, 0, 0)
    return isBefore(candidate, new Date())
  }, [date, normalizedTime])

  const handleTimeInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTime(e.target.value)
  }

  const handlePresetChange = (newTime: string) => {
    setTime(newTime)
  }

  const presetSelectValue = availableTimeOptions.includes(normalizedTime) ? normalizedTime : ""

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" size="lg" className={cn("px-4", className)} variant="outline">
            <span className="flex-1 flex items-center gap-2 text-sm">
              <CalendarDays className="size-4 shrink-0" />
              <span className="flex items-center gap-1.5 font-semibold truncate">
                {date ? format(date, "d MMMM", { locale: fr }) : "Définir la date et l'heure"}
                {date && normalizedTime && (
                  <span className="text-muted-foreground">, {normalizedTime}</span>
                )}
              </span>
            </span>
            <ChevronDown className="size-4! shrink-0" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[300px] sm:w-[320px] p-0" align={align}>
          <div className="w-full p-4 space-y-5">
            <Calendar
              mode="single"
              selected={date}
              onSelect={setDate}
              disabled={{ before: today }}
              className="p-0 w-full"
              locale={fr}
              formatters={{
                formatWeekdayName: (d) => d.toLocaleDateString("fr-FR", { weekday: "narrow" })
              }}
              classNames={{
                month_caption: "flex justify-start items-center h-9 ml-2",
                caption_label: "text-base font-semibold",
                nav: "absolute right-2 top-0 flex items-center gap-1",
                month: "space-y-4 w-full",
                day: cn(
                  "h-9 w-9 p-0 font-normal aria-selected:opacity-100 rounded-lg hover:bg-muted transition-colors"
                ),
              }}
            />

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-[13px] font-semibold text-foreground/80">
                  Heure de publication
                </h4>
                <span className="text-[11px] text-muted-foreground">Saisie libre ou créneau</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="relative flex items-center">
                  <Clock className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
                  <Input
                    type="time"
                    aria-label="Saisir l'heure personnalisée"
                    value={normalizedTime}
                    onChange={handleTimeInputChange}
                    className="h-9 pl-8 text-sm font-medium"
                  />
                </div>

                <Select value={presetSelectValue} onValueChange={handlePresetChange}>
                  <SelectTrigger className="h-9 w-full text-xs">
                    <SelectValue placeholder="Créneaux" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-[200px]">
                    {availableTimeOptions.map((slot) => (
                      <SelectItem key={slot} value={slot}>
                        <Clock className="size-3" />
                        {slot}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {date && isTimeNotAvailable && normalizedTime && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  <span>Cette heure est déjà passée.</span>
                  {availableTimeOptions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTime(availableTimeOptions[0])}
                      className="font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                      Prochain créneau
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t bg-muted/20 px-4 py-3">
            <Button
              type="button"
              size="lg"
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold sm:w-auto sm:px-5"
              onClick={() => setOpen(false)}
            >
              <Check className="size-4" />
              Valider
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {renderButton && renderButton(isDatePassed, isTimeNotAvailable)}
    </>
  )
}
