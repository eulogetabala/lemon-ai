import { buildLocalSystemPrompt, GEMINI_URL } from "@/lib/local-ai";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

const ACTIONS = ["generate", "rephrase", "shorten", "expand"] as const;
type ActionType = (typeof ACTIONS)[number];

const GEMINI_API_KEY = process.env.GOOGLE_AI_API_KEY;

async function callGemini(systemPrompt: string, userPrompt: string): Promise<string> {
    if (!GEMINI_API_KEY) throw new Error("GOOGLE_AI_API_KEY is not configured");

    const response = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.7 }
        })
    });

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`Gemini API error: ${err}`);
    }
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

export async function POST(request: NextRequest) {
    try {
        const { userId } = await auth();
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const { canUseAI } = await import("@/lib/plan-limits");
        const { resolvePlanForUserId } = await import("@/lib/plan-limits-server");
        const planId = await resolvePlanForUserId(userId);
        if (!canUseAI(planId)) {
            return NextResponse.json({ error: "La génération de contenu par IA nécessite le forfait Pro ou supérieur." }, { status: 403 });
        }

        const { action, content = "", prompt = "", channelId, sector, language } = await request.json()

        if (!ACTIONS.includes(action as ActionType)) {
            return NextResponse.json({ error: "Invalid action" }, { status: 400 })
        }
        if (action === "generate" && !prompt.trim()) {
            return NextResponse.json({ error: "Prompt is required for generate action" }, { status: 400 })
        }

        if (!GEMINI_API_KEY) {
            return NextResponse.json({ error: "L'assistant IA n'est pas encore configuré sur ce serveur." }, { status: 503 });
        }

        let channelType: string | undefined;
        let characterLimit: number | undefined;

        if (channelId) {
            const { supabase } = await getSupabaseServerClient();
            const { data: channelData, error: channelError } = await supabase
                .from("channel_types")
                .select("type, character_limit")
                .eq("id", channelId)
                .single();

            if (channelError || !channelData) {
                return NextResponse.json({ error: "Channel not found" }, { status: 404 });
            }
            channelType = channelData.type;
            characterLimit = channelData.character_limit;
        }

        const text = await callGemini(
            buildLocalSystemPrompt({ sector, language, channelType, characterLimit }),
            buildUserPrompt(action as ActionType, content, prompt)
        );

        return NextResponse.json({ content: text })
    } catch (error) {
        console.error("Error generating post:", error)
        return NextResponse.json({ error: "L'assistant n'a pas répondu. Réessayez dans un instant." }, { status: 500 })
    }
}

function buildUserPrompt(action: ActionType, content: string, prompt: string) {
    if (action === "generate") return `Rédige une publication à partir de cette demande :\n${prompt}`
    if (!content.trim()) throw new Error("Content is required for this action")
    if (action === "rephrase") return `Reformule cette publication sans en changer le sens :\n${content}`
    if (action === "shorten") return `Raccourcis cette publication en gardant le message principal :\n${content}`
    return `Développe cette publication avec des détails utiles, sur le même ton :\n${content}`
}
