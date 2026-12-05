"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import {
  removeAvatarAction,
  updateAvatarAction,
} from "@/features/profile/actions";

type Props = {
  avatarUrl: string | null;
  fullName: string;
};

function createCroppedImage(imageSrc: string, pixelCrop: Area): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Could not create canvas context."));
        return;
      }

      // Keep avatar images lightweight and consistently sized.
      const outputSize = 512;

      canvas.width = outputSize;
      canvas.height = outputSize;

      context.drawImage(
        image,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        outputSize,
        outputSize,
      );

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Could not create cropped image."));
            return;
          }

          resolve(blob);
        },
        "image/jpeg",
        0.88,
      );
    };

    image.onerror = () => reject(new Error("Could not load image."));
    image.src = imageSrc;
  });
}

export default function AvatarUpload({ avatarUrl, fullName }: Props) {
  const locale = useLocale();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState(avatarUrl);
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const [message, setMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isArabic = locale === "ar";
  const isBusy = isPending || isUploading;

  useEffect(() => {
    return () => {
      if (cropImage) {
        URL.revokeObjectURL(cropImage);
      }
    };
  }, [cropImage]);

  function openCropEditor(imageUrl: string) {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setCropImage(imageUrl);
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setMessage("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setMessage(
        isArabic
          ? "اختر صورة JPG أو PNG أو WebP."
          : "Choose a JPG, PNG, or WebP image.",
      );
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setMessage(
        isArabic
          ? "يجب ألا يتجاوز حجم الصورة 2 ميجابايت."
          : "Image must be 2 MB or smaller.",
      );
      event.target.value = "";
      return;
    }

    openCropEditor(URL.createObjectURL(file));
    event.target.value = "";
  }

  async function handleEditAvatar() {
    if (!preview) return;

    setMessage("");

    try {
      const response = await fetch(preview);

      if (!response.ok) {
        throw new Error("Could not load avatar.");
      }

      const blob = await response.blob();
      openCropEditor(URL.createObjectURL(blob));
    } catch (error) {
      console.error("Could not open avatar editor:", error);

      setMessage(
        isArabic
          ? "تعذر فتح الصورة للتعديل."
          : "Could not open the image for editing.",
      );
    }
  }

  function handleCancelCrop() {
    setCropImage(null);
    setCroppedAreaPixels(null);
  }

  async function handleSaveCrop() {
    if (!cropImage || !croppedAreaPixels) return;

    setIsUploading(true);
    setMessage("");

    const supabase = createClient();
    let uploadedPath: string | null = null;

    try {
      const croppedBlob = await createCroppedImage(
        cropImage,
        croppedAreaPixels,
      );

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setMessage(
          isArabic
            ? "انتهت الجلسة. سجّل الدخول مجددًا."
            : "Session expired. Please sign in again.",
        );
        return;
      }

      const path = `${user.id}/${crypto.randomUUID()}.jpg`;
      uploadedPath = path;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, croppedBlob, {
          cacheControl: "3600",
          contentType: "image/jpeg",
          upsert: false,
        });

      if (uploadError) {
        console.error("Avatar upload failed:", uploadError);
        setMessage(
          isArabic ? "تعذر رفع الصورة." : "Could not upload the image.",
        );
        return;
      }

      const result = await updateAvatarAction(path);

      if (result.status !== "success") {
        await supabase.storage.from("avatars").remove([path]);
        uploadedPath = null;

        setMessage(isArabic ? "تعذر حفظ الصورة." : "Could not save the image.");
        return;
      }

      const { data } = supabase.storage.from("avatars").getPublicUrl(path);

      setPreview(data.publicUrl);
      setCropImage(null);
      setCroppedAreaPixels(null);

      setMessage(
        isArabic
          ? "تم تحديث الصورة بنجاح."
          : "Profile picture updated successfully.",
      );

      router.refresh();
    } catch (error) {
      console.error("Avatar processing failed:", error);

      if (uploadedPath) {
        await supabase.storage.from("avatars").remove([uploadedPath]);
      }

      setMessage(
        isArabic
          ? "حدث خطأ أثناء معالجة الصورة."
          : "Something went wrong while processing the image.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  function handleRemoveAvatar() {
    setMessage("");

    startTransition(async () => {
      const result = await removeAvatarAction();

      if (result.status === "success") {
        setPreview(null);
        setMessage(
          isArabic
            ? "تم حذف الصورة بنجاح."
            : "Profile picture removed successfully.",
        );
        router.refresh();
      } else {
        setMessage(
          isArabic ? "تعذر حذف الصورة." : "Could not remove the image.",
        );
      }
    });
  }

  const initials =
    fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?";

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-secondary)] text-2xl font-bold text-[var(--primary)]">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt={fullName}
              className="size-full object-cover"
            />
          ) : (
            initials
          )}
        </div>

        <div className="space-y-2">
          <p className="font-semibold">
            {isArabic ? "الصورة الشخصية" : "Profile picture"}
          </p>

          <p className="text-sm text-[var(--muted)]">
            {isArabic
              ? "JPG أو PNG أو WebP — بحد أقصى 2 ميجابايت."
              : "JPG, PNG, or WebP — up to 2 MB."}
          </p>

          <div className="flex flex-wrap gap-2">
            {preview && (
              <button
                type="button"
                onClick={handleEditAvatar}
                disabled={isBusy}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--surface-secondary)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isArabic ? "تعديل الصورة" : "Edit picture"}
              </button>
            )}

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isBusy}
              className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--surface-secondary)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isArabic ? "تغيير الصورة" : "Change picture"}
            </button>

            {preview && (
              <button
                type="button"
                onClick={handleRemoveAvatar}
                disabled={isBusy}
                className="rounded-xl border border-red-500/30 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? (
                  <>
                    <LoaderCircle
                      size={15}
                      className="me-2 inline animate-loading-spin"
                    />
                    {isArabic ? "جارٍ الحذف..." : "Removing picture..."}
                  </>
                ) : (
                  isArabic ? "حذف الصورة" : "Remove picture"
                )}
              </button>
            )}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {message && (
            <p
              role="status"
              aria-live="polite"
              className="text-sm text-[var(--muted)]"
            >
              {message}
            </p>
          )}
        </div>
      </div>

      {cropImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="avatar-crop-title"
        >
          <div className="w-full max-w-lg space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl sm:p-6">
            <div>
              <h2 id="avatar-crop-title" className="text-lg font-bold">
                {isArabic ? "تعديل الصورة" : "Adjust your picture"}
              </h2>

              <p className="mt-1 text-sm text-[var(--muted)]">
                {isArabic
                  ? "حرّك الصورة وكبّرها حتى تحصل على النتيجة المناسبة."
                  : "Move and zoom the image to get the result you want."}
              </p>
            </div>

            <div className="relative h-80 overflow-hidden rounded-xl bg-black">
              <Cropper
                image={cropImage}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_, areaPixels) =>
                  setCroppedAreaPixels(areaPixels)
                }
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="avatar-zoom" className="font-medium">
                  {isArabic ? "تكبير الصورة" : "Zoom"}
                </label>

                <span className="text-[var(--muted)]">{zoom.toFixed(1)}x</span>
              </div>

              <input
                id="avatar-zoom"
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(event) => setZoom(Number(event.target.value))}
                className="w-full cursor-pointer accent-[var(--primary)]"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelCrop}
                disabled={isUploading}
                className="rounded-xl border border-[var(--border)] px-5 py-2.5 text-sm font-semibold transition hover:bg-[var(--surface-secondary)] disabled:opacity-60"
              >
                {isArabic ? "إلغاء" : "Cancel"}
              </button>

              <button
                type="button"
                onClick={handleSaveCrop}
                disabled={isUploading || !croppedAreaPixels}
                className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUploading ? (
                  <>
                    <LoaderCircle
                      size={16}
                      className="me-2 inline animate-loading-spin"
                    />
                    {isArabic ? "جارٍ رفع الصورة..." : "Uploading picture..."}
                  </>
                ) : isArabic ? (
                  "حفظ الصورة"
                ) : (
                  "Save picture"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
