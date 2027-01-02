
"use client";

import { useState } from "react";
import FeedbackModal from "@/components/FeedbackModal";

export default function MenuFeedbackButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          width: "100%",
          textAlign: "left",
          padding: "10px 14px",
          borderRadius: "10px",
          border: "1px solid #334155",
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        💬 অভিযোগ ও পরামর্শ
      </button>

      <FeedbackModal isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}
