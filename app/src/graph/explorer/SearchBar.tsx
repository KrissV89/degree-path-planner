import { useRef, useState } from 'react';
import { normalizeText } from '../../config/publication';
import type { ExplorerCourse } from '../layout';

interface SearchBarProps {
  courses: readonly ExplorerCourse[];
  onPick: (course: ExplorerCourse) => void;
  onStatus: (message: string) => void;
}

function findCourse(courses: readonly ExplorerCourse[], query: string): ExplorerCourse | undefined {
  const label = (c: ExplorerCourse) => normalizeText(`${c.name} · ${c.id}`);
  return (
    courses.find(
      (c) => label(c) === query || normalizeText(c.id) === query || normalizeText(c.name) === query,
    ) ?? courses.find((c) => label(c).includes(query))
  );
}

export function SearchBar({ courses, onPick, onStatus }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeText(query.trim());
    if (!normalized) {
      onStatus('Escribe una materia');
      return;
    }
    const match = findCourse(courses, normalized);
    if (!match) {
      inputRef.current?.setCustomValidity('No encontramos esa materia');
      inputRef.current?.reportValidity();
      return;
    }
    inputRef.current?.setCustomValidity('');
    onPick(match);
  };

  return (
    <form className="ex-search" onSubmit={submit}>
      <label className="ex-sr" htmlFor="ex-query">
        Buscar materia
      </label>
      <input
        ref={inputRef}
        id="ex-query"
        type="search"
        list="ex-courses"
        placeholder="Buscar materia"
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          e.currentTarget.setCustomValidity('');
        }}
      />
      <datalist id="ex-courses">
        {courses.map((c) => (
          <option key={c.id} value={`${c.name} · ${c.id}`} />
        ))}
      </datalist>
      <button type="submit">Buscar</button>
    </form>
  );
}
