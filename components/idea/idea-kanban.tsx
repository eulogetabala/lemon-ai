"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { MoreHorizontal, Plus, Lightbulb, Search, LayoutGrid, ListFilter, Layers } from "lucide-react"
import {
    DragDropContext,
    Droppable,
    Draggable,
    DropResult,
} from "@hello-pangea/dnd"
import { toast } from "sonner"
import { Button } from "../ui/button"
import { Skeleton } from "../ui/skeleton"
import { cn } from "@/lib/utils"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu"
import IdeaDialog from "./idea-dialog"
import { IdeaType } from "@/types/idea.type"
import { GenerateIdeasPopover } from "./generate-ideas-popover"

type Column = {
    id: string
    title: string
    ideas: IdeaType[]
}

const columnColors: Record<string, string> = {
    "À explorer": "bg-orange-100 text-orange-700 border-orange-200",
    "En cours": "bg-amber-100 text-amber-700 border-amber-200",
    "Validée": "bg-red-100 text-red-600 border-red-200",
    "Archivée": "bg-slate-100 text-slate-700 border-slate-200",
}

const IdeaKanban = () => {
    const queryClient = useQueryClient()
    const [localColumns, setLocalColumns] = useState<Column[]>([])
    const [showIdeaDialog, setShowIdeaDialog] = useState<boolean>(false)
    const [selectedIdea, setSelectedIdea] = useState<IdeaType | null>(null)
    const [selectedColumnId, setSelectedColumnId] = useState<string>("")

    const { data: ideaData, isPending } = useQuery({
        queryKey: ["ideas"],
        queryFn: async () => {
            const res = await fetch("/api/idea")
            if (!res.ok) throw new Error("Failed to fetch ideas")
            return res.json()
        },
    })

    const columns = localColumns.length > 0 ? localColumns : (ideaData?.groups ?? []) as Column[]

    const saveIdeaMutation = useMutation({
        mutationFn: async (idea: IdeaType) => {
            const response = await fetch("/api/idea", {
                method: "POST",
                keepalive: true,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: idea.id,
                    title: idea.title,
                    description: idea.description,
                    groupId: idea.groupId ?? idea.columnId,
                    images: idea.images,
                    sortOrder: idea.sortOrder
                })
            })
            if (!response.ok) throw new Error("Failed to save idea");
            return response.json()
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["ideas"] })
        },
        onError: (error) => {
            console.error("Failed to save idea:", error)
            toast.error("Échec de l'enregistrement de l'idée")
        }
    })

    const deleteIdeaMutation = useMutation({
        mutationFn: async (id: string) => {
            const res = await fetch(`/api/idea/${id}`, {
                method: "DELETE",
            })
            if (!res.ok) throw new Error("Failed to delete idea")
            return res.json()
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["ideas"] })
        },
        onError: (error) => {
            console.error("Failed to delete idea", error);
            toast.error("Échec de la suppression de l'idée")
        }
    })


    const handleDragEnd = (result: DropResult) => {
        const { source, destination } = result;
        if (!destination) return;
        if (source.droppableId === destination.droppableId && source.index === destination.index) {
            return;
        }

        const sourceColumn = columns.find(col => col.id === source.droppableId);
        const destinationColumn = columns.find(col => col.id === destination.droppableId);

        if (!sourceColumn || !destinationColumn) return;
        if (source.droppableId === destination.droppableId) {
            const newIdeas = [...sourceColumn.ideas]

            const [movedIdea] = newIdeas.splice(source.index, 1)
            movedIdea.sortOrder = destination.index;
            newIdeas.splice(destination.index, 0, movedIdea)

            const newColumns = columns.map(col =>
                col.id === sourceColumn.id ? { ...col, ideas: newIdeas } : col
            )
            setLocalColumns(newColumns)

            saveIdeaMutation.mutate({
                ...movedIdea,
                sortOrder: destination.index
            })
        } else {
            const sourceIdeas = [...sourceColumn.ideas];
            const destIdeas = [...destinationColumn.ideas];

            const [movedIdea] = sourceIdeas.splice(source.index, 1)

            movedIdea.sortOrder = destination.index;
            movedIdea.columnId = destination.droppableId;

            destIdeas.splice(destination.index, 0, movedIdea)

            const newColumns = columns.map(col => {
                if (col.id === sourceColumn.id) {
                    return { ...col, ideas: sourceIdeas }
                }
                if (col.id === destinationColumn.id) {
                    return { ...col, ideas: destIdeas }
                }
                return col
            })

            setLocalColumns(newColumns)

            saveIdeaMutation.mutate({
                ...movedIdea,
                columnId: destination.droppableId,
                sortOrder: destination.index
            })
        }
    }

    const handleAddIdea = (columnId: string) => {
        setSelectedIdea(null)
        setSelectedColumnId(columnId)
        setShowIdeaDialog(true)
    }

    const handleEditIdea = (idea: IdeaType, columnId: string) => {
        setSelectedIdea(idea)
        setSelectedColumnId(columnId)
        setShowIdeaDialog(true)
    }

    const handleSaveIdea = (idea: IdeaType) => {
        const nextGroupId = idea.groupId ?? idea.columnId ?? ((selectedColumnId || columns[0]?.id) ?? "")
        const normalizedIdea = {
            ...idea,
            groupId: nextGroupId,
            columnId: nextGroupId,
        }

        if (idea.id) {
            const newColumns = columns.map((col) => ({
                ...col,
                ideas: col.ideas.map((ideaCol) => (ideaCol.id === idea.id) ? {
                    ...ideaCol,
                    ...normalizedIdea
                } : ideaCol)
            }))
            setLocalColumns(newColumns)
        } else {
            const newIdea = { ...normalizedIdea, id: `temp-${Date.now()}` }
            const newColumn = columns.map((col) =>
                col.id === nextGroupId ? {
                    ...col,
                    ideas: [newIdea, ...col.ideas]
                }
                    : col
            )
            setLocalColumns(newColumn)
        }

        saveIdeaMutation.mutate(normalizedIdea, {
            onSuccess: () => {
                setSelectedIdea(null);
                setShowIdeaDialog(false)
            }
        })
    }

    const handleDeleteIdea = (columnId: string, ideaId: string) => {
        if (!ideaId) return;
        const newColumns = columns.map((col) =>
            col.id === columnId
                ? {
                    ...col,
                    ideas: col.ideas.filter((idea) => idea.id !== ideaId)
                }
                : col
        )
        setLocalColumns(newColumns)

        if (!ideaId.startsWith('temp-')) {
            deleteIdeaMutation.mutate(ideaId)
        }
    }

    const handleGeneratedIdea = (title: string, description: string) => {
        const targetColumnId = columns[0]?.id;
        if (!targetColumnId) return;

        const newIdea: IdeaType = {
            id: `temp-${Date.now()}`,
            title,
            description,
            columnId: targetColumnId,
        };

        const newColumns = columns.map((col) =>
            col.id === targetColumnId
                ? {
                    ...col,
                    ideas: [newIdea, ...col.ideas]
                }
                : col
        )
        setLocalColumns(newColumns);
        saveIdeaMutation.mutate({
            title: title,
            description: description,
            groupId: targetColumnId,
            columnId: targetColumnId,
            sortOrder: 0
        });
    }

    const totalIdeas = columns.reduce((sum, col) => sum + col.ideas.length, 0)

    return (
        <>
            <div className="min-h-[calc(100vh-120px)] rounded-[30px] border border-[#f7e7d9]/80 bg-[radial-gradient(circle_at_top_left,_rgba(251,146,60,0.18),_transparent_24%),linear-gradient(135deg,_#fffaf7_0%,_#fff3ec_28%,_#fef5ef_100%)] p-3 shadow-[0_30px_80px_-40px_rgba(154,92,18,0.24)] sm:p-4 lg:p-5">
                <header className="flex flex-col gap-3 border-b border-[#dfe6dc] pb-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-1 items-center gap-3 rounded-full border border-[#dfe8db] bg-white/80 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-sm">
                        <Search className="size-4 text-[#637166]" />
                        <input
                            value=""
                            readOnly
                            placeholder="Rechercher une idée..."
                            className="w-full border-0 bg-transparent text-sm text-[#2d352f] placeholder:text-[#78847d] focus:outline-none"
                        />
                        <span className="rounded-md border border-[#e6eadf] bg-[#f5f7f2] px-1.5 py-0.5 text-[10px] font-semibold text-[#5d685f]">⌘K</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        <span className="inline-flex rounded-full border border-[#dfe6dc] bg-white/80 px-2.5 py-1.5 text-[11px] font-bold text-[#405742]">
                            {totalIdeas} idées
                        </span>
                        <button className="inline-flex items-center gap-2 rounded-full border border-[#dfe6dc] bg-white px-3 py-2 text-[12px] font-semibold text-[#1a1f1b] shadow-sm transition hover:bg-[#f5f8f3]">
                            <LayoutGrid className="size-3.5" />
                            Tableau
                        </button>
                        <button className="inline-flex items-center gap-2 rounded-full border border-[#dfe6dc] bg-white px-3 py-2 text-[12px] font-semibold text-[#1a1f1b] shadow-sm transition hover:bg-[#f5f8f3]">
                            <ListFilter className="size-3.5" />
                            Liste
                        </button>
                        <GenerateIdeasPopover onGenerated={handleGeneratedIdea} />
                        <Button
                            className="h-9 rounded-full bg-[#101a17] px-4 text-[12px] font-bold text-white shadow-[0_10px_30px_-18px_rgba(16,26,23,0.9)] hover:bg-[#172c26]"
                            onClick={() => handleAddIdea(columns[0]?.id ?? "")}
                        >
                            <Plus className="mr-1.5 size-3.5" />
                            Nouvelle idée
                        </Button>
                    </div>
                </header>

                <div className="mt-4 flex flex-col gap-4 lg:mt-5">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="flex size-11 items-center justify-center rounded-2xl border border-[#f4d7b8] bg-[#fff1e6] text-[#c75b12] shadow-sm">
                                <Lightbulb className="size-[18px]" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-black tracking-[-0.05em] text-[#171c18]">Idées</h1>
                                <p className="text-xs text-[#5a665d]">Capturez et organisez votre pipeline de contenu</p>
                            </div>
                        </div>

                        <div className="hidden items-center gap-2 rounded-full border border-[#dfe6dc] bg-white/60 px-2.5 py-1.5 sm:flex">
                            <span className="h-2 w-2 rounded-full bg-[#f59e0b]" />
                            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#45534a]">Session créative</span>
                        </div>
                    </div>

                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_315px]">
                        <div className="overflow-hidden rounded-[26px] border border-[#dfe7dd] bg-white/45 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] backdrop-blur-sm sm:p-3">
                            {isPending ? (
                                <div className="grid h-full gap-3 md:grid-cols-2 xl:grid-cols-4">
                                    {[1, 2, 3, 4].map((i) => (
                                        <div key={i} className="rounded-[20px] border border-[#e2e6e0] bg-white p-3 shadow-sm">
                                            <Skeleton className="mb-3 h-7 w-24 rounded-full" />
                                            <div className="space-y-2.5">
                                                <Skeleton className="h-20 w-full rounded-xl" />
                                                <Skeleton className="h-24 w-full rounded-xl" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="h-full overflow-x-auto pb-2">
                                    <DragDropContext onDragEnd={handleDragEnd}>
                                        <div className="flex min-h-[420px] gap-3 md:grid md:grid-cols-2 md:gap-4 xl:grid-cols-4">
                                            {columns?.map((column) => {
                                                const colorClass = columnColors[column.title] ?? "bg-mist text-mute border-hairline"

                                                return (
                                                    <div
                                                        key={column.id}
                                                        className="flex min-h-[420px] min-w-[260px] flex-col rounded-[22px] border border-[#f6dec2] bg-[linear-gradient(180deg,_rgba(255,255,255,0.92)_0%,_rgba(255,246,238,0.96)_100%)] p-3 shadow-[0_16px_28px_-24px_rgba(17,20,16,0.32)] md:min-w-0"
                                                    >
                                                        <div className="mb-3 flex items-center justify-between px-1 pt-1">
                                                            <div className="flex items-center gap-2">
                                                                <span className={cn("inline-flex items-center rounded-full border px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em]", colorClass)}>
                                                                    {column.title}
                                                                </span>
                                                                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#edf1eb] px-1.5 text-[10px] font-bold text-[#525a54]">
                                                                    {column.ideas.length}
                                                                </span>
                                                            </div>
                                                            <button
                                                                onClick={() => handleAddIdea(column.id)}
                                                                className="inline-flex size-7 items-center justify-center rounded-full border border-[#e1e7e0] bg-white text-[#1c201d] transition hover:bg-[#f3f7f2]"
                                                            >
                                                                <Plus className="size-3.5" />
                                                            </button>
                                                        </div>

                                                        <Droppable droppableId={column.id}>
                                                            {(provided, snapshot) => (
                                                                <div
                                                                    ref={provided.innerRef}
                                                                    {...provided.droppableProps}
                                                                    className={cn(
                                                                        "flex min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-[18px] p-1 transition-all duration-200",
                                                                        snapshot.isDraggingOver && "bg-[#fff0e6]/90 ring-1 ring-[#f7b267]"
                                                                    )}
                                                                >
                                                                    {column?.ideas.map((idea, index) => (
                                                                        <Draggable key={idea.id || `idea-${index}`} draggableId={idea.id || `idea-${index}`} index={index}>
                                                                            {(provided, snapshot) => (
                                                                                <div
                                                                                    ref={provided.innerRef}
                                                                                    {...provided.draggableProps}
                                                                                    {...provided.dragHandleProps}
                                                                                    className={cn(
                                                                                        "group cursor-pointer rounded-[18px] border border-[#e2e8e1] bg-white p-3 text-left shadow-[0_18px_28px_-26px_rgba(17,20,16,0.32)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#d0e9a3] hover:shadow-[0_20px_38px_-26px_rgba(17,20,16,0.28)]",
                                                                                        snapshot.isDragging && "scale-[0.98] border-[#f5b267] shadow-[0_18px_34px_-26px_rgba(239,120,40,0.28)]"
                                                                                    )}
                                                                                    onClick={() => handleEditIdea(idea, column.id)}
                                                                                >
                                                                                    <div className="mb-2 flex items-start justify-between gap-2">
                                                                                        <h3 className="line-clamp-2 text-[13px] font-bold leading-snug text-[#171c18]">{idea.title}</h3>
                                                                                        <DropdownMenu>
                                                                                            <DropdownMenuTrigger asChild>
                                                                                                <button
                                                                                                    type="button"
                                                                                                    className="inline-flex size-6 items-center justify-center rounded-md text-[#66716a] opacity-0 transition group-hover:opacity-100 hover:bg-[#f3f6f2]"
                                                                                                >
                                                                                                    <MoreHorizontal className="size-3.5" />
                                                                                                </button>
                                                                                            </DropdownMenuTrigger>
                                                                                            <DropdownMenuContent>
                                                                                                <DropdownMenuItem onClick={() => handleEditIdea(idea, column.id)}>Modifier</DropdownMenuItem>
                                                                                                <DropdownMenuItem className="text-destructive" onSelect={() => handleDeleteIdea(column.id, idea.id || "")}>Supprimer</DropdownMenuItem>
                                                                                            </DropdownMenuContent>
                                                                                        </DropdownMenu>
                                                                                    </div>

                                                                                    {idea.description && (
                                                                                        <p className="line-clamp-4 text-[12px] leading-relaxed text-[#5d665f]">{idea.description}</p>
                                                                                    )}

                                                                                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-medium text-[#67736b]">
                                                                                        <span className="inline-flex items-center rounded-full border border-[#e5e9e3] bg-[#f6f8f4] px-2 py-1">
                                                                                            {idea.title.includes("React") ? "React" : idea.title.includes("JavaScript") ? "JavaScript" : "Idée"}
                                                                                        </span>
                                                                                        <span className="inline-flex items-center rounded-full border border-[#e5e9e3] bg-[#f6f8f4] px-2 py-1">3 min</span>
                                                                                    </div>
                                                                                </div>
                                                                            )}
                                                                        </Draggable>
                                                                    ))}
                                                                    {provided.placeholder}
                                                                </div>
                                                            )}
                                                        </Droppable>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    </DragDropContext>
                                </div>
                            )}
                        </div>

                        <aside className="rounded-[24px] border border-[#e1e7df] bg-[linear-gradient(180deg,_rgba(255,255,255,0.9)_0%,_rgba(240,246,232,0.95)_100%)] p-3 shadow-[0_22px_32px_-28px_rgba(17,20,16,0.3)]">
                            <div className="rounded-[20px] border border-[#f3dfcf] bg-[radial-gradient(circle_at_top,_rgba(251,146,60,0.18),_transparent_42%),_#fffaf7] p-4">
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div className="flex size-9 items-center justify-center rounded-xl bg-[#f97316] text-white shadow-sm">
                                            <Layers className="size-4" />
                                        </div>
                                        <span className="text-[12px] font-black uppercase tracking-[0.12em] text-[#1a221d]">Content Studio</span>
                                    </div>
                                    <span className="rounded-full border border-[#dfe6dc] bg-white px-2 py-0.5 text-[10px] font-bold text-[#536157]">Guide</span>
                                </div>

                                <h2 className="text-[18px] font-black tracking-[-0.04em] text-[#121915]">Transformez vos idées en contenus prêts à publier</h2>
                                <p className="mt-2 text-[12px] leading-relaxed text-[#55615a]">Chaque concept peut devenir un carrousel, un post court ou un thread adapté à chaque canal.</p>

                                <div className="mt-4 rounded-[18px] border border-[#d6e7c7] bg-white/70 p-3">
                                    <div className="flex items-center justify-between text-[12px] font-semibold text-[#2b362f]">
                                        <span>Objectif d’unité</span>
                                        <span className="text-[#1d6d45]">9/10</span>
                                    </div>
                                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#f8e3d2]">
                                        <div className="h-full w-[75%] rounded-full bg-[#f59e0b]" />
                                    </div>
                                </div>

                                <div className="mt-5 space-y-2">
                                    {[
                                        "Créer des hooks percutants",
                                        "Éduquer votre audience",
                                        "Renforcer votre personal brand",
                                        "Produire plus vite"
                                    ].map((item) => (
                                        <div key={item} className="flex items-center gap-2 rounded-full border border-[#dfe6dc] bg-white/75 px-2.5 py-2 text-[12px] text-[#27322d]">
                                            <span className="inline-flex size-4 items-center justify-center rounded-full bg-[#ffedd5] text-[10px] text-[#c2410c]">✓</span>
                                            {item}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </aside>
                    </div>
                </div>
            </div>

            <IdeaDialog
                open={showIdeaDialog}
                onOpenChange={(open) => {
                    setShowIdeaDialog(open)
                }}
                idea={selectedIdea ?? undefined}
                isSaving={saveIdeaMutation.isPending}
                selectedColumnId={selectedColumnId || columns[0]?.id || ""}
                columns={columns?.map((col) => ({
                    id: col.id,
                    title: col.title
                }))}
                onSave={handleSaveIdea}
            />
        </>
    )
}

export default IdeaKanban