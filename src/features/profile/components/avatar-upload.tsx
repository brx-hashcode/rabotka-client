import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Camera, Loader2, Plus, Smile, User } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DEFAULT_MAX_UPLOAD_BYTES,
  useFileUpload,
} from "@/hooks/use-file-upload";
import { useUpdateAvatar } from "@/hooks/use-update-avatar";
import { editProfileContent } from "@/content/profile";
import { AvatarBuilderDrawer } from "./avatar-builder-drawer";

const content = editProfileContent.avatar;

type AvatarUploadProps = Readonly<{
  readonly maxSize?: number;
  readonly className?: string;
  readonly defaultAvatar?: string | null;
  readonly onAvatarChange?: (avatarUrl: string) => void;
  /** `lg` where the photo is the whole screen (onboarding). */
  readonly size?: "md" | "lg";
}>;

export function AvatarUpload({
  maxSize = DEFAULT_MAX_UPLOAD_BYTES,
  className,
  defaultAvatar,
  onAvatarChange,
  size = "md",
}: AvatarUploadProps) {
  const large = size === "lg";
  const { mutate: uploadAvatar, isPending: isUploading } = useUpdateAvatar();
  // An illustrated avatar just made the photo: shown until the next pick.
  const [builtUrl, setBuiltUrl] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [choosing, setChoosing] = useState(false);

  const [
    { files, isDragging, errors },
    {
      removeFile,
      handleDragEnter,
      handleDragLeave,
      handleDragOver,
      handleDrop,
      openFileDialog,
      getInputProps,
    },
  ] = useFileUpload({
    maxFiles: 1,
    maxSize,
    accept: "image/png,image/jpeg,image/jpg",
    multiple: false,
    onFilesChange: (newFiles) => {
      if (newFiles.length > 0) {
        setBuiltUrl(null);
        const file = newFiles[0].file;
        uploadAvatar(file, {
          onSuccess: (data) => {
            onAvatarChange?.(data.avatarUrl);
          },
        });
      }
    },
  });

  const currentFile = files[0];
  const previewUrl = builtUrl || currentFile?.preview || defaultAvatar;

  useEffect(() => {
    return () => {
      files.forEach((f) => URL.revokeObjectURL(f.preview));
    };
  }, [files]);

  const renderAvatarContent = () => {
    if (isUploading) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-muted">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      );
    }

    if (previewUrl) {
      return (
        <img
          src={previewUrl}
          alt="Avatar"
          className="h-full w-full object-cover"
        />
      );
    }

    // No photo yet: a tinted disc that reads as « put yourself here », not a
    // grey hole that blends into the page.
    return (
      <div className="flex h-full w-full items-center justify-center bg-whatsapp/10">
        <User
          className={cn("text-whatsapp-dark", large ? "size-14" : "size-9")}
          strokeWidth={1.5}
        />
      </div>
    );
  };

  const hasPhoto = Boolean(previewUrl);
  const label = hasPhoto ? content.change : content.add;
  const BadgeIcon = hasPhoto ? Camera : Plus;

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <input {...getInputProps()} className="sr-only" />
      {/* The photo opens the choice, as on Instagram or WhatsApp: a small
          camera badge says it can be changed, one quiet link names it. */}
      <button
        type="button"
        className={cn(
          "relative rounded-full transition-transform active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-whatsapp/50 focus-visible:ring-offset-2",
          large ? "size-32" : "size-24",
          isDragging && "ring-2 ring-whatsapp ring-offset-2",
          isUploading && "pointer-events-none",
        )}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => setChoosing(true)}
        aria-label={label}
      >
        <span
          className={cn(
            "block size-full overflow-hidden rounded-full",
            // The shadow lifts a photo; an empty disc stays flat.
            hasPhoto && "shadow-soft",
          )}
        >
          {renderAvatarContent()}
        </span>
        <span
          aria-hidden
          className={cn(
            "absolute flex items-center justify-center rounded-full bg-whatsapp text-white shadow-soft ring-4 ring-background",
            large ? "bottom-1 right-1 size-10" : "bottom-0 right-0 size-8",
          )}
        >
          <BadgeIcon className={large ? "size-5" : "size-4"} />
        </span>
      </button>

      <button
        type="button"
        onClick={() => setChoosing(true)}
        disabled={isUploading}
        className="mt-1 rounded-full px-3 py-1.5 text-sm font-semibold text-whatsapp-dark transition-colors hover:bg-whatsapp/10 active:bg-whatsapp/15 disabled:opacity-50"
      >
        {isUploading ? content.uploading : label}
      </button>

      <Drawer open={choosing} onOpenChange={setChoosing}>
        <DrawerContent>
          <div className="mx-auto w-full">
            <DrawerHeader className="text-center">
              <DrawerTitle>{content.uploaded}</DrawerTitle>
              <DrawerDescription>{content.choose}</DrawerDescription>
            </DrawerHeader>
            <div className="space-y-1.5 px-4 pb-2">
              <ChoiceRow
                icon={Camera}
                title={content.upload}
                detail={content.hint}
                onClick={() => {
                  setChoosing(false);
                  openFileDialog();
                }}
              />
              <ChoiceRow
                icon={Smile}
                title={content.build}
                detail={content.buildHint}
                onClick={() => {
                  setChoosing(false);
                  setBuilding(true);
                }}
              />
            </div>
            <DrawerFooter>
              <DrawerClose asChild>
                <Button type="button" variant="outline">
                  Annuler
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </div>
        </DrawerContent>
      </Drawer>

      <AvatarBuilderDrawer
        open={building}
        onOpenChange={setBuilding}
        onSaved={(avatarUrl) => {
          if (currentFile) removeFile(currentFile.id);
          setBuiltUrl(avatarUrl);
          onAvatarChange?.(avatarUrl);
        }}
      />

      {errors.length > 0 && (
        <div className="text-center">
          {errors.map((error) => (
            <p key={error} className="text-xs text-destructive">
              {error}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function ChoiceRow({
  icon: Icon,
  title,
  detail,
  onClick,
}: Readonly<{
  icon: typeof Camera;
  title: string;
  detail: string;
  onClick: () => void;
}>) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl bg-card px-4 py-3 text-left shadow-soft transition-colors hover:bg-muted"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-whatsapp/10 text-whatsapp-dark">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">
          {title}
        </span>
        <span className="block text-xs text-muted-foreground">{detail}</span>
      </span>
    </button>
  );
}
