"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Modal from "@/components/modal";

export default function JoinLinkDialog({
  shopName,
  joinCode,
  botUsername,
  onClose,
}: {
  shopName: string;
  joinCode: string;
  botUsername: string | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const link = botUsername
    ? `https://t.me/${botUsername}?start=${joinCode}`
    : null;

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Modal title="Join link" onClose={onClose}>
      <p className="text-sm text-slate-700">
        Send this link to <strong>{shopName}</strong>. Opening it in Telegram
        and pressing Start connects the shop to PartsPantas.
      </p>

      {link ? (
        <>
          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs break-all">
            {link}
          </div>

          <div className="mt-4 flex justify-center">
            <QRCodeSVG value={link} size={160} />
          </div>

          <button
            type="button"
            onClick={copy}
            className="mt-4 w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
        </>
      ) : (
        <p className="mt-4 text-sm text-amber-700">
          TELEGRAM_BOT_USERNAME is not configured on the server, so the full
          link cannot be built. The shop&apos;s join code is{" "}
          <span className="font-mono">{joinCode}</span>.
        </p>
      )}
    </Modal>
  );
}
