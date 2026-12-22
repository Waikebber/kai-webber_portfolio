"use client";

interface Props {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export default function EditorPanel({ title, isOpen, onClose, children }: Props) {
  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-30" style={{ background: "rgba(0,0,0,0.4)" }} onClick={onClose} />
      )}
      <div
        inert={!isOpen}
        className="fixed top-0 right-0 h-screen w-[300px] z-40 flex flex-col transition-transform duration-300"
        style={{
          background: "#141417",
          borderLeft: "1px solid rgba(255,255,255,0.08)",
          transform: isOpen ? "translateX(0)" : "translateX(100%)",
        }}
      >
        <div
          className="flex items-center justify-between px-5 h-16 shrink-0"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}
        >
          <p className="text-warm-white text-[15px] font-medium">
            {title}
          </p>
          <button onClick={onClose} className="text-muted hover:text-warm-white transition-colors cursor-pointer">
            ✕
          </button>
        </div>

        {/* Reset the form without remounting the sliding drawer. */}
        <div key={isOpen ? "open" : "closed"} className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          {children}
        </div>
      </div>
    </>
  );
}
