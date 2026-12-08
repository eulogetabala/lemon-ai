"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Zap, CreditCard, ShoppingCart, Check, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CREDIT_PACKS, type CreditPack, formatFCFA } from "@/lib/credits";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pricePerCredit(pack: CreditPack): string {
  const perCredit = Math.round(pack.fcfa / pack.credits);
  return formatFCFA(perCredit);
}

// ─── Operator options ─────────────────────────────────────────────────────────

const OPERATORS = [
  { id: "mtn_momo", label: "MTN MoMo" },
  { id: "airtel_money", label: "Airtel Money" },
];

// ─── Main component ───────────────────────────────────────────────────────────

export default function CreditsWallet() {
  const [open, setOpen] = useState(false);
  const [selectedPack, setSelectedPack] = useState<string | null>(null);
  const [operator, setOperator] = useState<string>("mtn_momo");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  const { data, isLoading, refetch } = useQuery<{ balance: number }>({
    queryKey: ["credits-balance"],
    queryFn: async () => {
      const res = await fetch("/api/credits/balance");
      if (!res.ok) throw new Error("Erreur lors du chargement du solde");
      return res.json();
    },
    staleTime: 30_000,
  });

  const balance = data?.balance ?? 0;

  async function handlePay() {
    if (!selectedPack) {
      toast.error("Veuillez sélectionner un pack de crédits");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/credits/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packId: selectedPack, operator, phone: phone || undefined }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Erreur lors de la création du paiement");
        return;
      }

      toast.success("Redirection vers la page de paiement…");
      setOpen(false);
      window.location.href = json.checkoutUrl;
    } catch {
      toast.error("Une erreur inattendue s'est produite");
    } finally {
      setLoading(false);
    }
  }

  const selectedPackObj = CREDIT_PACKS.find((p) => p.id === selectedPack);

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) refetch(); }}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.07]"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#FF5722]/15 text-[#FF5722]">
              <Zap className="size-3.5" />
            </span>
            <span className="text-xs font-medium text-white/80">Crédits</span>
          </div>
          <div className="flex items-center gap-1.5">
            {isLoading ? (
              <span className="h-4 w-6 animate-pulse rounded bg-white/10" />
            ) : (
              <span className="text-xs font-bold text-[#FF5722]">{balance}</span>
            )}
            <span className="text-[10px] text-white/40">disponibles</span>
            <span className="ml-1 rounded-md border border-[#FF5722]/30 bg-[#FF5722]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#FF5722]">
              Recharger
            </span>
          </div>
        </button>
      </DialogTrigger>

      <DialogContent className="max-w-lg border border-white/[0.08] bg-[#0e111e] text-white p-0 overflow-hidden">
        <DialogHeader className="border-b border-white/[0.06] px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-bold text-white">
            <Zap className="size-4 text-[#FF5722]" />
            Recharger mes crédits de publication
          </DialogTitle>
          <p className="mt-0.5 text-[11px] text-white/50">
            1 crédit = 1 post publié · Utilisés uniquement quand la limite mensuelle est atteinte
          </p>
        </DialogHeader>

        <div className="px-5 py-4 space-y-4">
          {/* Solde actuel */}
          <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
            <Zap className="size-3.5 text-[#FF5722]" />
            <span className="text-xs text-white/60">Solde actuel :</span>
            <span className="text-sm font-bold text-white">{balance} crédit{balance !== 1 ? "s" : ""}</span>
          </div>

          {/* Packs */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">
              Choisir un pack
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {CREDIT_PACKS.map((pack) => {
                const isSelected = selectedPack === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setSelectedPack(pack.id)}
                    className={[
                      "relative flex flex-col rounded-xl border p-3 text-left transition-all",
                      isSelected
                        ? "border-[#FF5722] bg-[#FF5722]/10"
                        : "border-white/[0.08] bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]",
                    ].join(" ")}
                  >
                    {pack.popular && (
                      <span className="absolute -top-2 right-3 rounded-full bg-[#FF5722] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                        Populaire
                      </span>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-white">{pack.name}</span>
                      {isSelected && <Check className="size-3.5 text-[#FF5722]" />}
                    </div>
                    <span className="mt-1 text-lg font-black text-[#FF5722]">{pack.credits}</span>
                    <span className="text-[10px] text-white/40">crédits</span>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">{formatFCFA(pack.fcfa)}</span>
                      <span className="text-[10px] text-white/40">{pricePerCredit(pack)}/crédit</span>
                    </div>
                    <span className="mt-0.5 text-[10px] text-white/35">{pack.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Opérateur */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">
              Opérateur Mobile Money
            </p>
            <div className="flex gap-2">
              {OPERATORS.map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setOperator(op.id)}
                  className={[
                    "flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-all",
                    operator === op.id
                      ? "border-[#FF5722] bg-[#FF5722]/10 text-[#FF5722]"
                      : "border-white/[0.08] bg-white/[0.03] text-white/60 hover:border-white/20",
                  ].join(" ")}
                >
                  {operator === op.id && <Check className="size-3" />}
                  {op.label}
                </button>
              ))}
            </div>
          </div>

          {/* Téléphone */}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-white/40">
              Numéro de téléphone <span className="normal-case font-normal text-white/30">(optionnel)</span>
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="ex : 065 00 00 00"
              className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white placeholder-white/25 outline-none focus:border-[#FF5722]/50 focus:ring-0 transition-colors"
            />
          </div>

          {/* CTA */}
          <Button
            onClick={handlePay}
            disabled={loading || !selectedPack}
            className="w-full rounded-xl bg-[#FF5722] py-2.5 text-sm font-bold text-white hover:bg-[#F4511E] active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Chargement…
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <ShoppingCart className="size-4" />
                Payer via {OPERATORS.find((o) => o.id === operator)?.label}
                {selectedPackObj ? ` · ${formatFCFA(selectedPackObj.fcfa)}` : ""}
              </span>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
