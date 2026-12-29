export function CityPhoto({
  city,
  sizes,
  className,
}: {
  city: string;
  sizes: string;
  className?: string;
}) {
  const photo = `/valdoria/${city.toLowerCase()}`;
  return (
    <img
      className={className}
      alt=""
      src={photo + ".webp"}
      srcSet={`${photo}-480.webp 480w, ${photo}.webp 960w, ${photo}-1536.webp 1536w`}
      sizes={sizes}
    />
  );
}
