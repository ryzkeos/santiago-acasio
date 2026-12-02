import { Link } from 'react-router-dom';
import Cover from './Cover.jsx';
import StackBadge from './StackBadge.jsx';

export default function ComicCard({ comic }) {
  return (
    <Link to={`/comics/${comic.id}`} className="group flex flex-col gap-2.5 rounded-[10px]">
      <Cover comic={comic} className="aspect-[2/3] rounded-[10px]">
        <StackBadge position={comic.position} className="absolute top-2.5 left-2.5" />
      </Cover>
      <div>
        <div className="text-[15px] font-bold group-hover:text-accent">{comic.title}</div>
        <div className="mt-0.5 text-[13px] text-muted">
          {comic.author} · {comic.genre} · {comic.category}
        </div>
      </div>
    </Link>
  );
}
