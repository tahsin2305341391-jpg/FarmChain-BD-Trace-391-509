import { Icon, Photo } from '../../components/ui';
import { IMAGES } from '../../content/images';

/** Attribution for every photograph used in the interface (required by the CC BY / CC BY-SA licences). */
export default function CreditsPage() {
  return (
    <div className="container-page py-14 sm:py-20">
      <div className="mx-auto max-w-4xl">
        <p className="eyebrow">Photo credits</p>
        <h1 className="mt-3 text-4xl font-extrabold">Photography</h1>
        <p className="mt-4 max-w-2xl text-slate-500">
          The photographs on FarmChain Trace were taken in Bangladesh by the photographers below and published on
          Wikimedia Commons under Creative Commons licences. They have been resized and recompressed for the web;
          no other changes were made. Each image is stored on this site, not hot-linked.
        </p>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2">
          {Object.entries(IMAGES).map(([key, img]) => (
            <li key={key} className="card overflow-hidden">
              <Photo name={key} sizes="(min-width: 640px) 440px, 100vw" className="aspect-[16/9]" />
              <div className="p-5">
                <h2 className="text-base font-bold">{img.title}</h2>
                <p className="mt-1 text-sm text-slate-500">{img.alt}</p>
                <dl className="mt-4 space-y-1.5 text-sm">
                  <div className="flex gap-2"><dt className="w-20 shrink-0 font-semibold text-slate-700">Author</dt><dd className="text-slate-600">{img.author}</dd></div>
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0 font-semibold text-slate-700">Licence</dt>
                    <dd><a href={img.licenceUrl} target="_blank" rel="noopener noreferrer license" className="font-medium text-brand-700 hover:underline">{img.licence}</a></dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0 font-semibold text-slate-700">Source</dt>
                    <dd className="min-w-0">
                      <a href={img.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
                        Wikimedia Commons <Icon name="arrowRight" className="h-3.5 w-3.5 -rotate-45" />
                      </a>
                    </dd>
                  </div>
                </dl>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
