import { useState } from 'react';
import { NEUTRAL, voiceOf, type Gender, type Orientation, type Voice } from '../taglines/voice';

const GENDERS: [Gender, string][] = [
  ['woman', 'Woman'],
  ['man', 'Man'],
  ['nonbinary', 'Nonbinary'],
];
const ORIENTATIONS: [Orientation, string][] = [
  ['straight', 'Straight'],
  ['gay', 'Gay or lesbian'],
  ['bisexual', 'Bisexual'],
  ['other', 'Other'],
];

/** Asked while the export is being read. The answers only pick wording, and are never stored. */
export function AboutYou({ onDone, onCancel }: { onDone: (v: Voice) => void; onCancel: () => void }) {
  const [gender, setGender] = useState<Gender | null>(null);
  const [orientation, setOrientation] = useState<Orientation | null>(null);
  return (
    <section className="panel">
      <form
        className="screen"
        onSubmit={(e) => {
          e.preventDefault();
          if (gender && orientation) onDone(voiceOf(gender, orientation));
        }}
      >
        <h1>About you</h1>
        <p className="lede">This sets the wording of your report. It stays in your browser too.</p>
        <Choice legend="Gender" name="gender" options={GENDERS} value={gender} onChange={setGender} />
        <Choice legend="Sexual orientation" name="orientation" options={ORIENTATIONS} value={orientation} onChange={setOrientation} />
        <div className="about-actions">
          <button className="primary" disabled={!gender || !orientation}>
            See my report
          </button>
          <button type="button" className="link" onClick={() => onDone(NEUTRAL)}>
            Skip
          </button>
          <button type="button" className="link" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}

function Choice<T extends string>(props: {
  legend: string;
  name: string;
  options: [T, string][];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="choice">
      <legend>{props.legend}</legend>
      {props.options.map(([id, label]) => (
        <label key={id}>
          <input type="radio" name={props.name} checked={props.value === id} onChange={() => props.onChange(id)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
