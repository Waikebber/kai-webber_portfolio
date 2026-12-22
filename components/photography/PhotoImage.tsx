"use client";

import Image from "next/image";
import { useState } from "react";
import Spinner from "@/components/Spinner";
import { getPhotoUrl } from "@/lib/storage";
import type { Photo } from "@/types";

interface Props {
  photo: Pick<Photo, "filename" | "location">;
  thumbnail?: boolean;
}

export default function PhotoImage({ photo, thumbnail = false }: Props) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {!loaded && <Spinner size={thumbnail ? 24 : 32} />}
      <Image
        src={getPhotoUrl(photo.filename)}
        alt={photo.location}
        fill
        unoptimized
        className={thumbnail
          ? "object-cover transition-opacity duration-300"
          : "object-contain transition-opacity duration-300"}
        style={{ opacity: loaded ? 1 : 0 }}
        preload={!thumbnail}
        onLoad={() => setLoaded(true)}
      />
    </>
  );
}
