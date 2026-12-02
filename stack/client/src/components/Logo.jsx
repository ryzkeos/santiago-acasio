// ComicStacks logo. The dark version swaps the black ink for light so it reads on the dark theme.
// The brand cell is as wide as the catalog's filter column (250px incl. header padding), so its
// right border lines up with the sidebar divider below it.
export const brandCell =
  'flex items-center md:-my-[18px] md:w-[210px] md:shrink-0 md:self-stretch md:border-r md:border-border';

export default function Logo() {
  return (
    <>
      <img src="/comicstacks-logo.png" alt="ComicStacks" className="h-8 w-auto dark:hidden" />
      <img src="/comicstacks-logo-dark.png" alt="ComicStacks" className="hidden h-8 w-auto dark:block" />
    </>
  );
}
