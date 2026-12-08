import { getCreditsBalance } from "@/lib/credits";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const balance = await getCreditsBalance(userId);
    return NextResponse.json({ balance });
  } catch (error) {
    console.error("[credits/balance] GET error:", error);
    return NextResponse.json({ error: "Erreur interne du serveur" }, { status: 500 });
  }
}
