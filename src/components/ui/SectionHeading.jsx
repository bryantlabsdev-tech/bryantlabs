import ScrollReveal from "./ScrollReveal"

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  className = "",
}) {
  const alignment =
    align === "left"
      ? "items-start text-left"
      : "items-center text-center mx-auto max-w-3xl"

  return (
    <ScrollReveal className={`flex flex-col gap-3.5 sm:gap-4 ${alignment} ${className}`}>
      {eyebrow ? (
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-indigo-300/78">
          {eyebrow}
        </p>
      ) : null}
      <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl sm:leading-tight lg:text-4xl lg:leading-[1.08]">
        {title}
      </h2>
      {description ? (
        <p className="max-w-[44rem] text-sm leading-relaxed text-muted sm:text-base lg:text-[1.06rem] lg:leading-relaxed">
          {description}
        </p>
      ) : null}
    </ScrollReveal>
  )
}
