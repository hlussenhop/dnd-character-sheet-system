import React, { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Character, CharacterNote } from '../../types/dnd';
import { asList } from '../../utils/normalizeCharacter';

interface NotesSectionProps {
  character: Character;
  onUpdateCharacter: (character: Character) => void;
  variant?: 'sheet' | 'paper';
}

const savedNotes = (character: Character): CharacterNote[] => asList<CharacterNote>(character.notes);

const ColumnGlyph: React.FC<{ count: 1 | 2 | 3 }> = ({ count }) => {
  const inset = 3.25;
  const gap = 1.6;
  const width = (28 - inset * 2 - gap * (count - 1)) / count;
  return (
    <svg viewBox="0 0 28 20" className="h-4 w-6" aria-hidden="true">
      <rect x="1" y="1" width="26" height="18" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {Array.from({ length: count }, (_, index) => (
        <rect
          key={index}
          x={inset + index * (width + gap)}
          y="3.5"
          width={width}
          height="13"
          rx="0.4"
          fill="currentColor"
        />
      ))}
    </svg>
  );
};

export const NotesSection: React.FC<NotesSectionProps> = ({
  character,
  onUpdateCharacter,
  variant = 'sheet',
}) => {
  const paper = variant === 'paper';
  const [notes, setNotes] = useState<CharacterNote[]>(() => savedNotes(character));
  const notesRef = useRef(notes);
  const [columns, setColumns] = useState<1 | 2 | 3>(() => {
    const saved = Number(localStorage.getItem(`notes-columns-${character.id}`));
    return saved === 2 || saved === 3 ? saved : 1;
  });
  const chooseColumns = (count: 1 | 2 | 3) => {
    setColumns(count);
    localStorage.setItem(`notes-columns-${character.id}`, String(count));
  };
  const noteColumns = Array.from({ length: columns }, (_, column) => (
    notes.filter((_, index) => index % columns === column)
  ));

  const persist = (next: CharacterNote[]) => {
    notesRef.current = next;
    setNotes(next);
    onUpdateCharacter({ ...character, notes: next });
  };

  const edit = (id: string, patch: Partial<Pick<CharacterNote, 'title' | 'body'>>) => {
    const next = notesRef.current.map(note => (note.id === id ? { ...note, ...patch } : note));
    notesRef.current = next;
    setNotes(next);
  };

  const addNote = () => {
    persist([...notesRef.current, { id: crypto.randomUUID(), title: '', body: '' }]);
  };

  return (
    <section className="space-y-3" aria-label="Notes">
      <div className="flex items-center justify-between gap-3">
        <h2 className={paper
          ? 'font-cinzel text-lg font-bold text-[#1e140a] uppercase tracking-wide'
          : 'font-cinzel text-lg font-bold text-white uppercase tracking-wide'}
        >
          Notes
        </h2>
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Note columns"
            className={paper ? 'inline-flex border-2 border-[#1e140a]' : 'inline-flex overflow-hidden rounded-lg border border-theme-primary'}
          >
            {([1, 2, 3] as const).map(count => (
              <button
                key={count}
                type="button"
                aria-pressed={columns === count}
                aria-label={`${count} ${count === 1 ? 'column' : 'columns'}`}
                onClick={() => chooseColumns(count)}
                className={paper
                  ? `inline-flex items-center justify-center px-2 py-1.5 ${columns === count ? 'bg-[#1e140a] text-[#fcf6e3]' : 'bg-[#fcf6e3] text-[#1e140a]'}`
                  : `inline-flex items-center justify-center px-2 py-1.5 ${columns === count ? 'bg-accent-blue text-white' : 'bg-theme-secondary text-theme-muted hover:text-white'}`}
              >
                <ColumnGlyph count={count} />
              </button>
            ))}
          </div>
        <button
          type="button"
          onClick={addNote}
          className={paper
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 border-2 border-[#1e140a] bg-[#fcf6e3] text-[#1e140a] font-cinzel text-sm font-bold'
            : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-blue text-white text-sm font-medium hover:bg-accent-blue-light transition-colors'}
        >
          <Plus className="w-4 h-4" />
          Add a note
        </button>
        </div>
      </div>

      {notes.length === 0 && (
        <p className={paper ? 'font-eb-garamond text-[#3d2817]' : 'text-sm text-theme-muted'}>
          Notes you write here stay with this character.
        </p>
      )}

      <div className="flex items-start gap-4" data-columns={columns}>
        {noteColumns.map((column, columnIndex) => (
        <div key={columnIndex} className="flex min-w-0 flex-1 flex-col gap-3">
        {column.map(note => (
          <article
            key={note.id}
            className={paper
              ? 'bg-[#fcf6e3] border-2 border-[#1e140a] rounded-sm p-4 space-y-2'
              : 'bg-theme-secondary border border-theme-primary rounded-lg p-4 space-y-2'}
          >
            <div className="flex items-start gap-2">
              <input
                aria-label="Note title"
                value={note.title}
                placeholder="Title"
                autoFocus={note.title === '' && note.body === ''}
                onChange={event => edit(note.id, { title: event.target.value })}
                onBlur={() => persist(notesRef.current)}
                className={paper
                  ? 'min-w-0 flex-1 bg-transparent border-b border-[#1e140a]/40 font-cinzel text-lg text-[#1e140a] placeholder:text-[#3d2817]/50 focus:outline-none'
                  : 'min-w-0 flex-1 bg-transparent border-b border-theme-primary font-cinzel text-lg text-white placeholder:text-theme-disabled focus:outline-none focus:border-accent-blue'}
              />
              <button
                type="button"
                aria-label={note.title ? `Delete ${note.title}` : 'Delete note'}
                onClick={() => persist(notesRef.current.filter(item => item.id !== note.id))}
                className={paper
                  ? 'p-1 text-[#3d2817] hover:text-[#1e140a]'
                  : 'p-1 text-theme-muted hover:text-accent-red'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <textarea
              aria-label="Note text"
              value={note.body}
              placeholder="Write a note"
              rows={4}
              onChange={event => edit(note.id, { body: event.target.value })}
              onBlur={() => persist(notesRef.current)}
              className={paper
                ? 'w-full resize-y bg-transparent font-eb-garamond text-lg text-[#1e140a] placeholder:text-[#3d2817]/50 focus:outline-none'
                : 'w-full resize-y bg-transparent text-sm text-theme-primary placeholder:text-theme-disabled focus:outline-none'}
            />
          </article>
        ))}
        </div>
        ))}
      </div>
    </section>
  );
};
