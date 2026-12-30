import { useState } from 'react';
import type { Chapter } from '../content/types';
import { RichText } from './RichText';
import { sound } from '../lib/sound';

export function CheckpointQuiz({
  chapter,
  completed,
  savedChoice,
  onQuiz,
  onPass,
}: {
  chapter: Chapter;
  completed: boolean;
  savedChoice?: number;
  onQuiz: (chapterId: string, choice: number) => void;
  onPass: (chapterId: string) => void;
}) {
  const checkpoint = chapter.checkpoint;
  const [selected, setSelected] = useState<number | null>(() =>
    completed ? checkpoint.answer : typeof savedChoice === 'number' ? savedChoice : null,
  );
  const [checked, setChecked] = useState<boolean>(completed);
  const passed = checked && selected === checkpoint.answer;

  const choose = (index: number) => {
    if (passed || completed) return;
    setSelected(index);
    setChecked(false);
    onQuiz(chapter.id, index);
  };

  const check = () => {
    if (selected === null) return;
    setChecked(true);
    if (selected === checkpoint.answer) {
      onPass(chapter.id);
    } else {
      sound.play('error');
    }
  };

  return (
    <section className="quiz" data-testid="checkpoint" data-passed={passed || completed ? 'true' : 'false'}>
      <div className="quiz-head">
        <span className="quiz-label">Checkpoint</span>
        <span className="quiz-status">{passed || completed ? 'passed ✓' : 'pick one'}</span>
      </div>
      <fieldset className="quiz-fieldset">
        <legend className="quiz-question">
          <RichText text={checkpoint.question} />
        </legend>
        <div className="quiz-options">
          {checkpoint.options.map((option, index) => {
            const isSelected = selected === index;
            const isAnswer = index === checkpoint.answer;
            const showWrong = checked && isSelected && !isAnswer;
            const showCorrect = (checked && isSelected && isAnswer) || ((passed || completed) && isAnswer);
            return (
              <label
                key={index}
                className={`quiz-option${isSelected ? ' is-selected' : ''}${showCorrect ? ' is-correct' : ''}${showWrong ? ' is-wrong' : ''}`}
              >
                <input
                  type="radio"
                  name={`checkpoint-${chapter.id}`}
                  value={index}
                  checked={isSelected}
                  onChange={() => choose(index)}
                  disabled={passed || completed}
                />
                <span className="quiz-text">
                  <RichText text={option} />
                </span>
                {showCorrect && (
                  <span className="quiz-mark" aria-hidden="true">
                    ✓
                  </span>
                )}
                {showWrong && (
                  <span className="quiz-mark" aria-hidden="true">
                    ×
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="quiz-actions">
        {!(passed || completed) && (
          <button
            type="button"
            className="btn-minimal"
            onClick={check}
            disabled={selected === null}
            data-testid="check-answer"
          >
            Check answer
          </button>
        )}
        {checked && !passed && !completed && selected !== null && (
          <span className="quiz-feedback is-wrong" role="status">
            Not quite. Try another option.
          </span>
        )}
        {(passed || completed) && (
          <span className="quiz-feedback is-correct" role="status" data-testid="checkpoint-passed">
            Correct — chapter complete ✓
          </span>
        )}
      </div>

      {(passed || completed) && (
        <div className="quiz-explanation" role="status">
          <p>
            <RichText text={checkpoint.explanation} />
          </p>
        </div>
      )}
    </section>
  );
}
