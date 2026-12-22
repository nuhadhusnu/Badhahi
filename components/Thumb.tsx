const paths: Record<string, string> = {"Home": "M7 3v9h10M17 12v9M7 12v9M7 17h10", "Baby & Kids": "M4 4h3l2 9h9a7 7 0 00-7-8v8M10 17a2 2 0 100 4 2 2 0 000-4M17 17a2 2 0 100 4 2 2 0 000-4", "Electronics": "M3 5h18v11H3zM8 20h8M12 16v4", "Clothes": "M8 4L3 8l3 4 2-1v9h8v-9l2 1 3-4-5-4c-1 3-7 3-8 0z", "Plants/Produce": "M12 21v-9M12 12C5 13 4 7 4 5c5 0 8 2 8 7zM12 14c6 1 8-4 8-7-5 0-8 2-8 7z", "Other": "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"};
export default function Thumb({ category }: { category: string }) {
  return <div className="thumb icon"><svg aria-hidden width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d={paths[category] || paths.Other} /></svg></div>;
}
