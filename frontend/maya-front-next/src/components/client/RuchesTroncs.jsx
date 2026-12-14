"use client";

import { useState } from "react";

// V9 §022 — image et vidéo AUTHENTIQUES des ruches-troncs du rucher (fournies par Dimitri), en
// en-tête de la fiche. Proportions d'origine conservées (portrait). La vidéo n'est téléchargée
// que si le client la demande : la page n'affiche d'abord que son image d'attente.
const IMG = "/images/heritage-images/ruches-troncs-rucher";
const VIDEO = "/images/videos/video-ruches-troncs-rucher";

const TEXT = {
  fr: { title: "Nos ruches-troncs", alt: "Ruches-troncs posées sur leurs supports de bois, au bord d'une bambouseraie", play: "Voir la vidéo du rucher", video: "Vidéo des ruches-troncs du rucher", close: "Fermer la vidéo" },
  en: { title: "Our log hives", alt: "Log hives resting on wooden stands at the edge of a bamboo grove", play: "Watch the apiary video", video: "Video of the log hives at the apiary", close: "Close the video" },
  ar: { title: "خلايانا المصنوعة من جذوع الأشجار", alt: "خلايا من جذوع الأشجار على حوامل خشبية عند حافة بستان من الخيزران", play: "شاهد فيديو المنحل", video: "فيديو خلايا جذوع الأشجار في المنحل", close: "إغلاق الفيديو" },
  zh: { title: "我们的树干蜂箱", alt: "竹林边安放在木架上的树干蜂箱", play: "观看蜂场视频", video: "蜂场树干蜂箱视频", close: "关闭视频" },
  ja: { title: "私たちの丸太巣箱", alt: "竹林のほとりで木の台に据えられた丸太巣箱", play: "養蜂場の動画を見る", video: "養蜂場の丸太巣箱の動画", close: "動画を閉じる" },
  ko: { title: "우리의 통나무 벌통", alt: "대나무 숲 가장자리의 나무 받침대 위에 놓인 통나무 벌통", play: "양봉장 영상 보기", video: "양봉장 통나무 벌통 영상", close: "영상 닫기" },
};

export default function RuchesTroncs({ lang }) {
  const t = TEXT[lang] || TEXT.fr;
  const [playing, setPlaying] = useState(false);
  return (
    <figure className="rt">
      <style>{`
        .rt { margin:0 0 26px; text-align:center; }
        .rt-media { display:block; width:auto; max-width:100%; height:auto; max-height:min(72vh, 760px); margin:0 auto; border:1px solid rgba(217,163,95,.3); background:#000; }
        .rt figcaption { color:#d9a35f; letter-spacing:.18em; text-transform:uppercase; font-size:13px; margin:12px 0 10px; }
      `}</style>
      {playing ? (
        // Vidéo d'ambiance sans paroles : aucun sous-titre à fournir.
        <video className="rt-media" controls autoPlay playsInline preload="none" width={720} height={1280} poster={`${VIDEO}-affiche.webp`} aria-label={t.video}>
          <source src={`${VIDEO}-web.mp4`} type="video/mp4" />
        </video>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- deux tailles WebP préparées, proportions d'origine
        <img className="rt-media" src={`${IMG}.webp`} srcSet={`${IMG}-640.webp 640w, ${IMG}.webp 1080w`} sizes="(max-width: 480px) 100vw, 430px" width={1080} height={1912} alt={t.alt} fetchPriority="high" />
      )}
      <figcaption>{t.title}</figcaption>
      <button type="button" className="ci-btn" style={{ minHeight: 44 }} onClick={() => setPlaying((v) => !v)}>{playing ? t.close : `▶ ${t.play}`}</button>
    </figure>
  );
}
