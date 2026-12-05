import { eq } from "drizzle-orm";
import { db } from "@/db";
import { requestShops, requests, shops } from "@/db/schema";
import QuoteForm from "./quote-form";

type Props = { params: Promise<{ token: string }> };

async function lookup(token: string) {
  return (
    await db
      .select({
        requestId: requests.id,
        requestStatus: requests.status,
        makeName: requests.makeName,
        modelName: requests.modelName,
        year: requests.year,
        partText: requests.partText,
        note: requests.note,
        shopName: shops.name,
      })
      .from(requestShops)
      .innerJoin(requests, eq(requestShops.requestId, requests.id))
      .innerJoin(shops, eq(requestShops.shopId, shops.id))
      .where(eq(requestShops.formToken, token))
  )[0];
}

export default async function QuotePage({ params }: Props) {
  const { token } = await params;
  const form = await lookup(token);

  if (!form) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-8">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-red-600">
            This form link is not valid.
          </p>
        </div>
      </main>
    );
  }

  if (form.requestStatus !== "open") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-8">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-amber-700">
            This request is already ordered or closed. No further quotes are
            accepted.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-8">
      <QuoteForm
        token={token}
        shopName={form.shopName}
        car={`${form.makeName} ${form.modelName} ${form.year}`}
        part={form.partText ?? "—"}
        note={form.note}
      />
    </main>
  );
}
