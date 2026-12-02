import { useEffect } from 'react';
import { usePlatform } from '../../context/PlatformContext.tsx';

export function SeoHead({
  title,
  description,
  image,
  schemaJson,
}: {
  title?: string;
  description?: string;
  image?: string | null;
  schemaJson?: Record<string, unknown> | null;
}) {
  const { settings } = usePlatform();
  const siteName = settings.site_name || 'دليل | DALEEL';
  const finalTitle = title ? `${title} | ${siteName}` : `${siteName} — ${settings.site_slogan || 'دليلك للإعلانات والفرص والخدمات'}`;
  const finalDesc =
    description ||
    settings.site_description ||
    'منصة دليل (DALEEL) — بوابتك العربية لاستعراض الإعلانات والفرص والخدمات.';
  const finalImage = image || settings.og_image || '';

  useEffect(() => {
    document.title = finalTitle;

    const setMeta = (selector: string, attr: string, key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    setMeta('meta[name="description"]', 'name', 'description', finalDesc);
    setMeta('meta[property="og:title"]', 'property', 'og:title', finalTitle);
    setMeta('meta[property="og:description"]', 'property', 'og:description', finalDesc);
    setMeta('meta[property="og:url"]', 'property', 'og:url', window.location.href);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', finalTitle);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', finalDesc);
    if (finalImage) {
      const absImg = finalImage.startsWith('http')
        ? finalImage
        : `${window.location.origin}${finalImage}`;
      setMeta('meta[property="og:image"]', 'property', 'og:image', absImg);
      setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', absImg);
    }

    const existingScript = document.getElementById('daleel-jsonld');
    if (schemaJson) {
      let scriptEl = existingScript as HTMLScriptElement | null;
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = 'daleel-jsonld';
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(schemaJson);
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [finalTitle, finalDesc, finalImage, schemaJson]);

  return null;
}
