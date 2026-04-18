import React, { useCallback, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Upload, FileText, X, FileCode, File, CloudUpload } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface DocumentPanelProps {
  label: string;
  text: string;
  onTextChange: (text: string) => void;
  fileName?: string;
  onFileNameChange: (name: string | undefined) => void;
}

const ACCEPTED_TYPES = [
  "text/plain",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
];
const ACCEPTED_EXTENSIONS = [".txt", ".pdf", ".docx", ".doc", ".js", ".ts", ".tsx", ".jsx", ".py", ".java", ".cpp", ".c", ".go", ".rs", ".rb", ".php", ".html", ".css", ".md"];

const getFileIcon = (name: string) => {
  const ext = name.split(".").pop()?.toLowerCase();
  if (["js", "ts", "tsx", "jsx", "py", "java", "cpp", "c", "go", "rs", "rb", "php"].includes(ext || ""))
    return <FileCode className="h-4 w-4" />;
  return <FileText className="h-4 w-4" />;
};

const DocumentPanel: React.FC<DocumentPanelProps> = ({
  label,
  text,
  onTextChange,
  fileName,
  onFileNameChange,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(
    async (file: globalThis.File) => {
      const ext = "." + file.name.split(".").pop()?.toLowerCase();
      const isAccepted =
        ACCEPTED_TYPES.includes(file.type) ||
        ACCEPTED_EXTENSIONS.includes(ext);

      if (!isAccepted) {
        toast({ title: "Unsupported file type", description: `${file.name} is not supported.`, variant: "destructive" });
        return;
      }

      if (file.type === "application/pdf" || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || file.type === "application/msword") {
        const reader = new FileReader();
        reader.onload = () => {
          const base64 = (reader.result as string).split(",")[1];
          onTextChange(`__FILE_BASE64__:${file.type}:${base64}`);
          onFileNameChange(file.name);
        };
        reader.readAsDataURL(file);
        return;
      }

      const content = await file.text();
      onTextChange(content);
      onFileNameChange(file.name);
    },
    [onTextChange, onFileNameChange]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const clearFile = () => {
    onTextChange("");
    onFileNameChange(undefined);
  };

  const charCount = text.startsWith("__FILE_BASE64__") ? 0 : text.length;
  const wordCount = text.startsWith("__FILE_BASE64__") ? 0 : text.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div
      className={`glass-card-hover rounded-2xl flex flex-col h-full transition-all duration-300 ${
        isDragging ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""
      }`}
    >
      {/* Header */}
      <div className="px-6 pt-6 pb-3 flex items-center gap-3">
        <div className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-primary to-accent animate-pulse" />
        <h3 className="text-lg font-bold tracking-tight">{label}</h3>
      </div>

      {/* Content */}
      <div className="px-6 pb-6 flex-1 flex flex-col gap-3">
        {fileName && (
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary/80 text-sm border border-border/50">
            {getFileIcon(fileName)}
            <span className="truncate flex-1 font-medium">{fileName}</span>
            <Button variant="ghost" size="icon" className="h-6 w-6 rounded-lg hover:bg-destructive/10 hover:text-destructive" onClick={clearFile}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        )}

        <div
          className="flex-1 relative"
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={() => setIsDragging(false)}
        >
          {!text && !fileName && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 pointer-events-none z-10">
              <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center border border-border/30">
                <CloudUpload className="h-7 w-7 text-muted-foreground/60" />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold text-muted-foreground">Drop a file here or paste text</p>
                <p className="text-xs text-muted-foreground/50 mt-1.5">TXT file</p>
              </div>
            </div>
          )}
          <Textarea
            value={text.startsWith("__FILE_BASE64__") ? `[Binary file: ${fileName}]` : text}
            onChange={(e) => {
              onTextChange(e.target.value);
              if (fileName) onFileNameChange(undefined);
            }}
            readOnly={text.startsWith("__FILE_BASE64__")}
            placeholder=""
            className="h-full min-h-[260px] resize-none font-mono text-sm bg-transparent rounded-xl border-border/50 focus:ring-2 focus:ring-primary/20 transition-all"
          />
        </div>

        <div className="flex items-center justify-between">
          <label className="cursor-pointer">
            <input
              type="file"
              className="hidden"
              accept={ACCEPTED_EXTENSIONS.join(",")}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = "";
              }}
            />
            <Button variant="outline" size="sm" asChild className="rounded-xl border-border/50 hover:border-primary/30 hover:bg-primary/5 transition-all">
              <span>
                <File className="h-3.5 w-3.5" />
                Upload File
              </span>
            </Button>
          </label>
          <span className="text-xs text-muted-foreground/70 font-mono">
            {wordCount > 0 ? `${wordCount} words · ${charCount.toLocaleString()} chars` : ""}
          </span>
        </div>
      </div>
    </div>
  );
};

export default DocumentPanel;
