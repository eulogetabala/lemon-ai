"use client"
import React, { useMemo, useState } from "react";
import { set } from "date-fns";
import { getChannelIcon } from "@/constants/channels";
import { ConnectedAccountType } from "@/types/channel.type";
import { ImageObject } from "@/types/post.type";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { cn } from "@/lib/utils";
import { Layers, Lightbulb, PenTool, ScanEye, SlidersHorizontal, XIcon } from "lucide-react";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { toast } from "sonner";
import ChannelAvatar from "../channel-avatar";
import ContentTextarea from "../content-textarea";
import { HugeiconsIcon } from "@hugeicons/react";
import IdeasList from "./ideas-list";
import PreviewPanel from "./preview";
import { POST_STATUS, PostStatus } from "@/constants/post";
import { parseScheduleTime, ScheduleDatePicker } from "./schedule-date-picker";
import Link from "next/link";
import { Spinner } from "../ui/spinner";
import { AIAssistant } from "./ai-assitant";
import { getPlainTextLength, normalizeSocialPostText, stripRichTextFormatting } from "@/lib/rich-text";
import { getRecommendedTimes } from "@/lib/congo-ai-context";

type PropsType = {
    open: boolean
    onOpenChange: (open: boolean) => void
    selectedDate?: Date | null
    /** Draft to start from. Give the dialog a new `key` to apply another one. */
    initialText?: string
}

type ChannelContent = {
    title: string
    text: string
    images: ImageObject[]
}

type ActionTabType = "ideas" | "ai" | "preview"

type IdeaSelectInput = {
    title?: string
    description?: string
    images?: ImageObject[]
}

type CreatePostPayload = {
    posts: {
        userChannelId: string
        content: string
        images: ImageObject[]
    }[]
    scheduledAt: string
    status?: PostStatus
}

// Placeholders left by ready-made drafts and by the assistant, e.g. "[prix]".
const BLANK_TO_FILL = /\[(?:votre|prix|numéro|adresse|date|horaires)[^\]\n]*\]/i;

const EMPTY_CONTENT: ChannelContent = { title: "", text: "", images: [] };

const rightTabs = [
    { id: "ideas" as ActionTabType, label: "Idées", icon: Lightbulb },
    { id: "ai" as ActionTabType, label: "Assistant", icon: PenTool },
    { id: "preview" as ActionTabType, label: "Aperçu", icon: ScanEye },
]

const CreatePostDialog = ({ open, onOpenChange, selectedDate, initialText = "" }: PropsType) => {
    const queryClient = useQueryClient();
    const [globalContent, setGlobalContent] = useState<ChannelContent>(() => ({ ...EMPTY_CONTENT, text: initialText }));
    const [channelContent, setChannelContent] = useState<Record<string, ChannelContent>>({});
    const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
    const [customizePerChannel, setCustomizePerChannel] = useState(false);
    const [activeChannelTab, setActiveChannelTab] = useState<string>("");
    const [selectedRightTab, setSelectedRightTab] = useState<ActionTabType | null>(null);
    const [activePreview, setActivePreview] = useState<string>("");
    const [dateOverride, setDateOverride] = useState<Date | undefined>(undefined);
    const [defaultDate] = useState<Date>(() => new Date());
    const [timeSlot, setTimeSlot] = useState<string>(() =>
        initialText && selectedDate && selectedDate > new Date() ? "09:00" : ""
    );

    const date = dateOverride ?? selectedDate ?? defaultDate;

    const { data, isPending } = useQuery({
        queryKey: ["channels"],
        queryFn: async () => {
            const res = await fetch("/api/channel");
            return res.json();
        },
    });

    const channelsData = useMemo(
        () => (data?.accounts ?? []) as ConnectedAccountType[],
        [data?.accounts]
    );
    const hasConnectedChannel = channelsData.length > 0;

    const channels = useMemo(() => {
        if (isPending) return [];
        return channelsData.map((channel) => ({
            ...channel,
            icon: getChannelIcon(channel.type),
        })) as ConnectedAccountType[];
    }, [isPending, channelsData]);

    const connectedChannels = channels;
    const selectedChannelsList = useMemo(
        () => channels.filter((channel) => selectedChannels.includes(channel.id)),
        [channels, selectedChannels]
    );

    const isCustomizing = customizePerChannel && selectedChannelsList.length >= 2;
    const effectiveActiveChannelId = selectedChannels.includes(activeChannelTab)
        ? activeChannelTab
        : (selectedChannelsList[0]?.id ?? "");

    const activeChannel = useMemo(
        () => selectedChannelsList.find((c) => c.id === effectiveActiveChannelId) ?? null,
        [selectedChannelsList, effectiveActiveChannelId]
    );

    const activeContent: ChannelContent = useMemo(() => {
        if (isCustomizing && effectiveActiveChannelId) {
            return channelContent[effectiveActiveChannelId] ?? EMPTY_CONTENT;
        }
        return globalContent;
    }, [isCustomizing, effectiveActiveChannelId, channelContent, globalContent]);

    const effectivePreviewId = selectedChannels.includes(activePreview)
        ? activePreview
        : (effectiveActiveChannelId || selectedChannelsList[0]?.id || "");

    const previewChannel = channels.find((c) => c.id === effectivePreviewId) ?? null;
    const previewContent = isCustomizing && effectivePreviewId
        ? (channelContent[effectivePreviewId] ?? EMPTY_CONTENT)
        : globalContent;

    const strictestChannel = useMemo(() => {
        if (selectedChannelsList.length === 0) return null;
        return selectedChannelsList.reduce<ConnectedAccountType | null>((minCh, ch) => {
            const chLimit = Number(ch.character_limit);
            if (!chLimit || Number.isNaN(chLimit)) return minCh;
            if (!minCh) return ch;
            return chLimit < Number(minCh.character_limit) ? ch : minCh;
        }, null);
    }, [selectedChannelsList]);

    const createPostMutation = useMutation({
        mutationFn: async ({ posts, scheduledAt, status }: CreatePostPayload) => {
            const response = await fetch("/api/post", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ posts, scheduledAt, status }),
            });
            if (!response.ok) {
                const err = await response.json().catch(() => null);
                throw new Error(err?.error || "Échec de l'enregistrement de la publication");
            }
            return response.json();
        },
        onSuccess: (data, variables) => {
            toast.success(
                `${data.posts.length} publication(s) ${variables.status === POST_STATUS.DRAFT ? "enregistrée(s) en brouillon" : "planifiée(s)"} avec succès`
            );
            queryClient.invalidateQueries({
                predicate: (query) => query.queryKey[0] === "posts",
            });
            handleOpenChange(false);
        },
        onError: (error: Error) => {
            console.error("failed to create post", error);
            toast.error(error?.message || "Échec de l'enregistrement de la publication");
        },
    });

    const handleSelectRightTab = (tab: ActionTabType) => {
        setSelectedRightTab((prev) => (prev === tab ? null : tab));
    };

    const handleSelectAll = () => {
        if (selectedChannels.length === connectedChannels.length) {
            setSelectedChannels([]);
            setCustomizePerChannel(false);
            setActiveChannelTab("");
            setActivePreview("");
            return;
        }

        const allIds = connectedChannels.map((c) => c.id);
        setSelectedChannels(allIds);
        if (allIds.length > 0) {
            setActiveChannelTab((prev) => (prev && allIds.includes(prev) ? prev : allIds[0]));
            setActivePreview((prev) => (prev && allIds.includes(prev) ? prev : allIds[0]));
        }
    };

    const toggleChannel = (channelId: string) => {
        const isSelected = selectedChannels.includes(channelId);
        const nextSelected = isSelected
            ? selectedChannels.filter((id) => id !== channelId)
            : [...selectedChannels, channelId];

        if (isSelected) {
            // If leaving customized multi-channel mode down to 1 channel, preserve its content in globalContent
            if (customizePerChannel && nextSelected.length === 1) {
                const remainingId = nextSelected[0];
                const remainingContent = channelContent[remainingId];
                if (remainingContent && (remainingContent.title || remainingContent.text || remainingContent.images.length > 0)) {
                    setGlobalContent(remainingContent);
                }
                setCustomizePerChannel(false);
            } else if (nextSelected.length < 2) {
                setCustomizePerChannel(false);
            }

            if (activeChannelTab === channelId) {
                setActiveChannelTab(nextSelected[0] ?? "");
            }
            if (activePreview === channelId) {
                setActivePreview(nextSelected[0] ?? "");
            }
        } else {
            if (customizePerChannel) {
                setChannelContent((prev) => {
                    const existing = prev[channelId];
                    const isEmpty = !existing || (!existing.title && !existing.text && !existing.images.length);
                    if (!isEmpty) return prev;
                    return {
                        ...prev,
                        [channelId]: {
                            title: globalContent.title,
                            text: globalContent.text,
                            images: [...globalContent.images],
                        },
                    };
                });
                setActiveChannelTab(channelId);
            } else if (!activeChannelTab) {
                setActiveChannelTab(channelId);
            }
            setActivePreview(channelId);
        }

        setSelectedChannels(nextSelected);
    };

    const handleToggleCustomize = () => {
        if (isCustomizing) {
            // Returning to unified mode: keep globalContent (or copy from active tab if global is empty)
            const hasGlobal = Boolean(globalContent.title || globalContent.text || globalContent.images.length);
            if (!hasGlobal && effectiveActiveChannelId && channelContent[effectiveActiveChannelId]) {
                setGlobalContent(channelContent[effectiveActiveChannelId]);
            }
            setCustomizePerChannel(false);
            return;
        }

        // Entering per-channel mode: seed each selected channel from globalContent if empty
        setChannelContent((prev) => {
            const next = { ...prev };
            selectedChannelsList.forEach((channel) => {
                const existing = next[channel.id];
                const isEmpty = !existing || (!existing.title && !existing.text && !existing.images.length);
                if (isEmpty) {
                    next[channel.id] = {
                        title: globalContent.title,
                        text: globalContent.text,
                        images: [...globalContent.images],
                    };
                }
            });
            return next;
        });

        const firstId = selectedChannelsList[0]?.id ?? "";
        setActiveChannelTab(firstId);
        setActivePreview(firstId);
        setCustomizePerChannel(true);
    };

    const updateActiveContent = (updater: (prev: ChannelContent) => ChannelContent) => {
        if (isCustomizing && effectiveActiveChannelId) {
            setChannelContent((prev) => ({
                ...prev,
                [effectiveActiveChannelId]: updater(prev[effectiveActiveChannelId] ?? EMPTY_CONTENT),
            }));
        } else {
            setGlobalContent((prev) => updater(prev));
        }
    };

    const handleTextChange = (text: string) => {
        if (isCustomizing && activeChannel) {
            const limit = Number(activeChannel.character_limit);
            if (limit > 0 && getPlainTextLength(text) > limit) {
                return;
            }
        }
        updateActiveContent((prev) => ({ ...prev, text }));
    };

    const handleTitleChange = (title: string) => {
        updateActiveContent((prev) => ({ ...prev, title }));
    };

    const handleImagesChange = (images: ImageObject[]) => {
        updateActiveContent((prev) => ({ ...prev, images }));
    };

    const handleIdeaSelect = (idea: IdeaSelectInput) => {
        if (!hasConnectedChannel) {
            toast.error("Connectez au moins un canal pour ajouter une idée");
            return;
        }
        updateActiveContent(() => ({
            title: idea.title || "",
            text: idea.description || "",
            images: idea.images || [],
        }));
    };

    const handleCreatePost = (status?: PostStatus) => {
        if (selectedChannelsList.length === 0) {
            toast.error("Sélectionnez au moins un canal");
            return;
        }

        const postPayloads = selectedChannelsList.map((channel) => {
            const content = isCustomizing
                ? (channelContent[channel.id] ?? EMPTY_CONTENT)
                : globalContent;
            const finalContent = [content.title, content.text]
                .filter((value) => stripRichTextFormatting(value).trim())
                .join("\n\n");

            return {
                channel,
                userChannelId: channel.id,
                content: finalContent,
                plainLength: getPlainTextLength(content.text),
                images: content.images,
            };
        });

        if (postPayloads.some((post) => !stripRichTextFormatting(post.content).trim())) {
            toast.error("Chaque canal sélectionné doit avoir du contenu");
            return;
        }

        const overLimitPost = postPayloads.find((post) => {
            const limit = Number(post.channel.character_limit);
            return limit > 0 && post.plainLength > limit;
        });

        if (overLimitPost) {
            toast.error(
                `Le texte dépasse la limite de ${overLimitPost.channel.character_limit} caractères pour ${overLimitPost.channel.name}. Raccourcissez-le ou personnalisez par réseau.`
            );
            return;
        }

        const blank = status !== POST_STATUS.DRAFT
            && postPayloads.map((post) => post.content.match(BLANK_TO_FILL)?.[0]).find(Boolean);
        if (blank) {
            toast.error(`Complétez ${blank} avant de programmer, ou enregistrez en brouillon.`);
            return;
        }

        let scheduleAt = date ? new Date(date) : new Date();
        if (timeSlot) {
            const parsedTime = parseScheduleTime(timeSlot);
            if (parsedTime) {
                scheduleAt = set(scheduleAt, {
                    hours: parsedTime.hours,
                    minutes: parsedTime.minutes,
                    seconds: 0,
                    milliseconds: 0,
                });
            }
        }

        createPostMutation.mutate({
            posts: postPayloads.map(({ userChannelId, content, images }) => ({
                userChannelId,
                content,
                images,
            })),
            scheduledAt: scheduleAt.toISOString(),
            status,
        });
    };

    const handleOpenChange = (nextOpen: boolean) => {
        onOpenChange(nextOpen);
        if (!nextOpen) {
            setGlobalContent(EMPTY_CONTENT);
            setChannelContent({});
            setCustomizePerChannel(false);
            setActiveChannelTab("");
            setActivePreview("");
            setSelectedRightTab(null);
            setDateOverride(undefined);
            setTimeSlot("");
            setSelectedChannels([]);
        }
    };

    const limitChannel = isCustomizing ? activeChannel : strictestChannel;
    const activeLimit = limitChannel ? Number(limitChannel.character_limit) : 0;
    const currentTextLength = getPlainTextLength(activeContent.text || "");
    const isOverLimit = activeLimit > 0 && currentTextLength > activeLimit;
    const isNearLimit = activeLimit > 0 && currentTextLength >= activeLimit * 0.9;

    const timeChannel = activeChannel ?? selectedChannelsList[0];
    const recommendedTimes = timeChannel ? getRecommendedTimes(timeChannel.type) : [];
    const whatsappText = normalizeSocialPostText(
        [activeContent.title, activeContent.text].filter(Boolean).join("\n\n")
    );
    // WhatsApp has no scheduling API: we open it with the text, the user picks status or group.
    const shareOnWhatsApp = () => {
        window.open(`https://wa.me/?text=${encodeURIComponent(whatsappText)}`, "_blank", "noopener,noreferrer");
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent
                showCloseButton={false}
                aria-describedby={undefined}
                className={cn(
                    "flex! flex-col gap-0 overflow-hidden border-0 bg-background p-0 shadow-none sm:rounded-[30px] sm:border sm:shadow-[0_30px_80px_-32px_rgba(15,23,42,0.45)]",
                    "h-[100dvh] max-h-[100dvh] w-full max-w-full sm:h-[min(700px,92dvh)] sm:max-h-[92dvh]",
                    selectedRightTab
                        ? "sm:w-[calc(100vw-2rem)] sm:max-w-[920px] lg:max-w-[1080px]"
                        : "sm:w-[calc(100vw-2rem)] sm:max-w-[760px]"
                )}
            >
                {/* ── Header (toujours visible) ── */}
                <DialogHeader className="shrink-0 border-b border-border/70 bg-background/80 px-4 py-3 backdrop-blur-sm sm:px-6">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:size-9">
                                <PenTool className="size-4" />
                            </div>
                            <DialogTitle className="truncate text-base font-semibold text-foreground">
                                Créer une publication
                            </DialogTitle>
                        </div>

                        <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 rounded-full border border-border bg-muted/30 p-1">
                                {rightTabs.map((tab) => (
                                    <Button
                                        key={tab.id}
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        aria-label={tab.label}
                                        className={cn(
                                            "h-7 rounded-full px-2.5 sm:h-8 sm:px-3",
                                            selectedRightTab === tab.id
                                                ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:text-primary-foreground"
                                                : "text-muted-foreground hover:bg-background hover:text-foreground"
                                        )}
                                        onClick={() => handleSelectRightTab(tab.id)}
                                    >
                                        <tab.icon className="size-4" />
                                        <span className="hidden sm:inline">{tab.label}</span>
                                    </Button>
                                ))}
                            </div>

                            <DialogClose asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Fermer"
                                    className="text-muted-foreground hover:bg-muted"
                                >
                                    <XIcon className="size-4" />
                                </Button>
                            </DialogClose>
                        </div>
                    </div>
                </DialogHeader>

                {/* ── Corps central (scrollable, ne masque jamais le footer) ── */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
                    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                        {/* Sélecteur de réseaux */}
                        <div className="channel--selector shrink-0 border-b border-border/70 bg-muted/[0.28] px-4 py-3 sm:px-6">
                            {channels.length > 0 && !isPending && (
                                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                                    <button
                                        type="button"
                                        className="inline-flex items-center rounded-full border border-border/80 bg-background/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                                        onClick={handleSelectAll}
                                    >
                                        {selectedChannels.length === connectedChannels.length
                                            ? "Tout désélectionner"
                                            : "Tout sélectionner"}
                                    </button>
                                    {selectedChannels.length > 0 && (
                                        <span className="text-[11px] font-medium text-muted-foreground">
                                            {selectedChannels.length} réseau{selectedChannels.length > 1 ? "x" : ""} sélectionné{selectedChannels.length > 1 ? "s" : ""}
                                        </span>
                                    )}
                                </div>
                            )}

                            <div className="flex gap-3 overflow-x-auto px-1 py-1 sm:flex-wrap">
                                {isPending ? (
                                    Array.from({ length: 6 }).map((_, index) => (
                                        <Skeleton key={index} className="size-[52px] shrink-0 rounded-2xl" />
                                    ))
                                ) : (
                                    channels.map((channel) => {
                                        const selected = selectedChannels.includes(channel.id);
                                        return (
                                            <Tooltip key={channel.id}>
                                                <TooltipTrigger asChild>
                                                    <button
                                                        type="button"
                                                        style={{ "--channel-color": channel.color } as React.CSSProperties}
                                                        className={cn(
                                                            "relative shrink-0 cursor-pointer rounded-2xl p-0.5 transition-all",
                                                            selected
                                                                ? "ring-2 ring-(--channel-color) ring-offset-2 ring-offset-background"
                                                                : "opacity-65 grayscale hover:opacity-100"
                                                        )}
                                                        onClick={() => toggleChannel(channel.id)}
                                                    >
                                                        <ChannelAvatar
                                                            type={channel.type}
                                                            color={channel.color}
                                                            profileImage={channel.profile_image}
                                                        />
                                                    </button>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    {channel.handle ? `@${channel.handle}` : channel.name}
                                                </TooltipContent>
                                            </Tooltip>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {/* Éditeur unique (commun par défaut, ou par onglet si personnalisé) */}
                        <div className="channel--content relative flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3 sm:px-6 sm:py-4">
                            {selectedChannelsList.length >= 2 && (
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/80 bg-muted/30 px-3 py-2">
                                    {isCustomizing ? (
                                        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
                                            {selectedChannelsList.map((channel) => {
                                                const icon = getChannelIcon(channel.type);
                                                const isTabActive = effectiveActiveChannelId === channel.id;
                                                return (
                                                    <button
                                                        key={channel.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveChannelTab(channel.id);
                                                            setActivePreview(channel.id);
                                                        }}
                                                        className={cn(
                                                            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                                                            isTabActive
                                                                ? "bg-background text-foreground shadow-sm ring-1 ring-border"
                                                                : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                                                        )}
                                                    >
                                                        <HugeiconsIcon
                                                            icon={icon}
                                                            className="size-4 shrink-0 rounded p-[2px] text-white!"
                                                            style={{ background: channel.color }}
                                                        />
                                                        <span className="max-w-[110px] truncate">
                                                            {channel.handle ? `@${channel.handle}` : channel.name}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                                            <Layers className="size-3.5 shrink-0 text-primary" />
                                            <span className="truncate font-medium text-foreground">
                                                Contenu commun pour {selectedChannelsList.length} réseaux
                                            </span>
                                        </div>
                                    )}

                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handleToggleCustomize}
                                        className="h-7 shrink-0 gap-1.5 rounded-full px-2.5 text-[11px] font-medium"
                                    >
                                        <SlidersHorizontal className="size-3" />
                                        {isCustomizing ? "Contenu commun" : "Personnaliser par réseau"}
                                    </Button>
                                </div>
                            )}

                            <div className="rounded-3xl border border-border bg-background p-3 shadow-sm sm:p-4">
                                {selectedChannelsList.length === 1 && (
                                    <div className="mb-2.5 flex items-center gap-2 border-b border-border/60 pb-2 text-xs text-muted-foreground">
                                        <HugeiconsIcon
                                            icon={getChannelIcon(selectedChannelsList[0].type)}
                                            className="size-4 shrink-0 rounded p-[2px] text-white!"
                                            style={{ background: selectedChannelsList[0].color }}
                                        />
                                        <span className="truncate font-medium text-foreground">
                                            {selectedChannelsList[0].name}
                                            {selectedChannelsList[0].handle ? ` · @${selectedChannelsList[0].handle}` : ""}
                                        </span>
                                    </div>
                                )}

                                <ContentTextarea
                                    value={activeContent.text || ""}
                                    title={activeContent.title || ""}
                                    images={activeContent.images || []}
                                    placeholder={
                                        selectedChannelsList.length === 0
                                            ? "Rédigez votre contenu principal ici... Il sera appliqué aux réseaux sélectionnés"
                                            : isCustomizing && activeChannel
                                                ? `Contenu personnalisé pour ${activeChannel.name}...`
                                                : "Rédigez votre publication ou laissez-vous inspirer par l'IA..."
                                    }
                                    minHeight={210}
                                    showAIAssistant={true}
                                    disabled={!hasConnectedChannel}
                                    showTitleInput={true}
                                    contentClass="text-sm placeholder:opacity-50 pt-0!"
                                    onAIAssistantClick={() => setSelectedRightTab("ai")}
                                    onChange={handleTextChange}
                                    onTitleChange={handleTitleChange}
                                    onImagesChange={handleImagesChange}
                                    renderToolbarRight={
                                        activeLimit > 0 ? (
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={cn(
                                                        "rounded-full px-2 py-0.5 text-[10px] font-medium",
                                                        isOverLimit
                                                            ? "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400"
                                                            : isNearLimit
                                                                ? "bg-orange-100 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400"
                                                                : "bg-muted text-muted-foreground"
                                                    )}
                                                >
                                                    {currentTextLength} / {activeLimit}
                                                    {!isCustomizing && selectedChannelsList.length >= 2 && limitChannel
                                                        ? ` (${limitChannel.name})`
                                                        : ""}
                                                </span>
                                            </div>
                                        ) : undefined
                                    }
                                />
                            </div>
                        </div>
                    </div>

                    {/* Panneau latéral droit (Idées / Assistant / Aperçu) */}
                    {selectedRightTab && (
                        <div className="max-h-[38dvh] shrink-0 overflow-y-auto border-t border-border bg-muted/30 md:h-full md:max-h-none md:w-[320px] md:border-l md:border-t-0 lg:w-[360px]">
                            <div className="flex h-full flex-col py-4">
                                {selectedRightTab === "ai" && (
                                    <div className="px-4 sm:px-6">
                                        <AIAssistant
                                            content={stripRichTextFormatting(activeContent.text || "")}
                                            channelId={
                                                activeChannel?.channel_type_id ??
                                                selectedChannelsList[0]?.channel_type_id
                                            }
                                            onGenerate={(generated: string) => {
                                                updateActiveContent((prev) => ({
                                                    ...prev,
                                                    text: generated,
                                                }));
                                            }}
                                        />
                                    </div>
                                )}

                                {selectedRightTab === "ideas" && (
                                    <IdeasList onSelect={handleIdeaSelect} />
                                )}

                                {selectedRightTab === "preview" && (
                                    <div className="flex h-full flex-col gap-3">
                                        {selectedChannelsList.length >= 2 && (
                                            <div className="flex items-center gap-1.5 overflow-x-auto px-4 sm:px-6">
                                                {selectedChannelsList.map((ch) => (
                                                    <button
                                                        key={ch.id}
                                                        type="button"
                                                        onClick={() => setActivePreview(ch.id)}
                                                        className={cn(
                                                            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                                                            effectivePreviewId === ch.id
                                                                ? "border-primary bg-primary/10 text-primary"
                                                                : "border-border bg-background text-muted-foreground hover:text-foreground"
                                                        )}
                                                    >
                                                        {ch.name}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                        <PreviewPanel
                                            channel={previewChannel}
                                            content={previewContent}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Footer (boutons de publication toujours visibles) ── */}
                <div className="shrink-0 border-t border-border/70 bg-background px-4 py-3 sm:px-6">
                    <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground empty:hidden">
                        {hasConnectedChannel && recommendedTimes.length > 0 && (
                            <>
                                <span>Heures conseillées</span>
                                {recommendedTimes.map((time) => (
                                    <button
                                        key={time}
                                        type="button"
                                        aria-pressed={timeSlot === time}
                                        onClick={() => setTimeSlot(time)}
                                        className={cn("rounded-full border px-2.5 py-0.5 font-medium", timeSlot === time ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:border-primary")}
                                    >
                                        {time}
                                    </button>
                                ))}
                            </>
                        )}
                        {whatsappText.trim() && (
                            <button type="button" onClick={shareOnWhatsApp} className="ml-auto pl-2 font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-4">
                                Envoyer sur WhatsApp
                            </button>
                        )}
                    </div>
                    {hasConnectedChannel ? (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <Button
                                type="button"
                                size="lg"
                                variant="ghost"
                                className="w-full sm:w-auto"
                                disabled={createPostMutation.isPending}
                                onClick={() => handleCreatePost(POST_STATUS.DRAFT)}
                            >
                                {createPostMutation.isPending && createPostMutation.variables?.status === POST_STATUS.DRAFT && <Spinner />}
                                Enregistrer le brouillon
                            </Button>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <ScheduleDatePicker
                                    date={date}
                                    setDate={setDateOverride}
                                    time={timeSlot}
                                    setTime={setTimeSlot}
                                    className="w-full sm:w-auto"
                                    renderButton={(isDatePassed, isTimeNotAvailable) => (
                                        <Button
                                            type="button"
                                            size="lg"
                                            className="w-full border border-primary bg-primary px-4 text-primary-foreground hover:bg-primary/90 sm:w-auto"
                                            disabled={createPostMutation.isPending || !date || !timeSlot || isDatePassed || isTimeNotAvailable}
                                            onClick={() => {
                                                if (isDatePassed || isTimeNotAvailable) {
                                                    toast.error("Veuillez sélectionner une date et une heure valides");
                                                    return;
                                                }
                                                handleCreatePost();
                                            }}
                                        >
                                            {createPostMutation.isPending && createPostMutation.variables?.status === undefined && <Spinner />}
                                            Planifier la publication
                                        </Button>
                                    )}
                                />
                            </div>
                        </div>
                    ) : (
                        <Button size="lg" className="w-full bg-primary text-primary-foreground" asChild>
                            <Link href="/settings">Connectez un canal pour publier</Link>
                        </Button>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default CreatePostDialog;
