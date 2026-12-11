import Link from "next/link";
import { halls, rooms, type Exhibit, type RoomId } from "./layout";
import { JobMatcherEntry } from "./job-matcher-entry";
import styles from "./quick-portfolio.module.css";

export const portfolioDownload = "/museum/portfolio.pdf";

export function QuickPortfolio({ name, exhibits, gallery, published }: {
  name: string;
  exhibits: Exhibit[];
  gallery?: RoomId;
  published: boolean;
}) {
  const welcome = exhibits.find(item => item.id === "welcome");
  const resume = exhibits.find(item => item.id === "contact")?.links?.find(link => link.label === "R?sum?");
  const active = rooms.find(room => room.id === gallery);
  const tourUrl = active ? "/?view=3d&gallery=" + active.id : "/?view=3d";

  return <main className={styles.portfolio} id="quick-portfolio">
    <a className={styles.skip} href="#quick-content">Skip to portfolio content</a>
    <header className={styles.hero}>
      <div className={styles.identity}>
        <span className={styles.seal} aria-hidden="true">{name.charAt(0)}</span>
        <p className={styles.eyebrow}>Quick portfolio view</p>
      </div>
      <h1>{name}</h1>
      {welcome?.copy && <p className={styles.introduction}>{welcome.copy}</p>}
      {welcome?.facts?.filter(fact => fact && fact !== welcome.copy).map(fact => <p key={fact}>{fact}</p>)}
      <div className={styles.actions}>
        <a href={portfolioDownload} download="Mariya-Merchant-Portfolio.pdf">Download portfolio PDF</a>
        {resume && <a href={resume.href}>Open r?sum?</a>}
        <Link href={tourUrl} prefetch={false}>Enter the 3D museum</Link>
      </div>
    </header>
    <div className={styles.body}>
      <nav className={styles.directory} aria-label="Portfolio galleries">
        {halls.map(hall => <div key={hall.id}>
          <p>{hall.name}</p>
          <ul>{rooms.filter(room => room.hall === hall.id && room.id !== "entrance").map(room =>
            <li key={room.id}><a href={`#gallery-${room.id}`}>{room.name}</a></li>)}</ul>
        </div>)}
      </nav>
      <div className={styles.content} id="quick-content" tabIndex={-1}>
        <JobMatcherEntry exhibits={exhibits} published={published} />
        {halls.map(hall => <section className={styles.hall} key={hall.id} aria-labelledby={`quick-${hall.id}`}>
          <h2 className={styles.eyebrow} id={`quick-${hall.id}`}>{hall.name}</h2>
          {rooms.filter(room => room.hall === hall.id && room.id !== "entrance").map(room => {
            const records = exhibits.filter(item => item.room === room.id);
            if (!records.length && room.id !== "innovation") return null;
            return <section className={styles.gallery} id={`gallery-${room.id}`} key={room.id}>
              <h3>{room.name}</h3>
              {room.id === "innovation" && !published && <p role="status">Published projects are temporarily unavailable.</p>}
              {(room.id === "innovation" ? [
                { title: undefined, entries: records.filter(item => !item.experience) },
                { title: "Professional Journey", entries: records.filter(item => item.experience) },
              ] : [{ title: undefined, entries: records }]).map(({ title, entries }) => <section key={title ?? room.id}>
              {title && <h3 id="professional-journey">{title}</h3>}
              {title && !entries.length && <p>Professional experience exhibits will appear here once published.</p>}
              <div className={styles.catalog}>
                {entries.map(item => <article id={`quick-${item.id}`} key={item.id} data-tool={item.tool}>
                  {item.group && item.group !== room.name && <p className={styles.category}>{item.group}</p>}
                  <h4>{item.title}</h4>
                  {(item.credentialPreview || item.image) &&
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className={styles.credential} src={item.credentialPreview ?? item.image} alt={item.credentialPreview ? item.title + " credential" : ""}
                      loading="lazy" decoding="async" referrerPolicy="no-referrer" />}
                  {item.summary && <p>{item.summary}</p>}
                  {item.copy && <p className={styles.copy}>{item.copy}</p>}
                  {!!item.facts?.some(Boolean) && <p>{item.facts.filter(Boolean).join(" · ")}</p>}
                  {item.sections?.filter(section => section.items.length).map(section =>
                    <p key={section.title}><strong>{section.title}</strong> {section.items.join(" · ")}</p>)}
                  {!!item.related?.length && <ul className={styles.links} aria-label="Related work">
                    {item.related.map(related => <li key={related.id}><a href={`#quick-${related.id}`}>{related.title}</a></li>)}
                  </ul>}
                  {!!item.links?.length && <ul className={styles.links} aria-label={`Links for ${item.title}`}>
                    {item.links.map(({ label, href }) => <li key={label + href}><a href={href}>{label}</a></li>)}
                  </ul>}
                  {item.tool && <Link className={styles.tourLink} prefetch={false} href={`/?view=3d&gallery=${room.id}&exhibit=${item.id}`}>Visit the exhibit in 3D</Link>}
                </article>)}
              </div>
              </section>)}
            </section>;
          })}
        </section>)}
      </div>
    </div>
  </main>;
}
