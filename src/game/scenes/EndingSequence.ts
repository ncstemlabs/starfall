import { soundEngine } from '../../audio/soundEngine';

interface EndingStep {
  id: string;
  title: string;
  text: string;
  durationMs: number;
}

const STEPS: EndingStep[] = [
  {
    id: 'implode',
    title: 'THE ANCIENT ONE FALLS',
    text: 'The oldest light in the galaxy goes dark. The Core collapses inward.',
    durationMs: 4200
  },
  {
    id: 'explode',
    title: 'THE GALAXY EXPLODES',
    text: 'Every star burns at once. Shockwaves tear through the empty sectors.',
    durationMs: 4200
  },
  {
    id: 'reverse',
    title: 'TIME REVERSES',
    text: 'The light pulls back in. Fire returns to the stars it came from.',
    durationMs: 4200
  },
  {
    id: 'home',
    title: 'HOME',
    text: 'You come out of the fold above your home world. It is still there.',
    durationMs: 4200
  },
  {
    id: 'restored',
    title: 'THE PEOPLE COME BACK',
    text: 'Lights switch on across the cities. The population is restored.',
    durationMs: 4200
  },
  {
    id: 'victory',
    title: 'YOU SAVED THE PLANET',
    text: 'The galaxy survives because you would not let go.',
    durationMs: 0
  }
];

/**
 * Plays the Adventure ending: implosion, supernova, time reversal, homecoming,
 * restored population and the final victory card. Skippable at any point.
 */
export class EndingSequence {
  public static play(host: HTMLElement | null, onExit: () => void): void {
    const layer = document.getElementById('ui-layer');
    if (!layer) {
      onExit();
      return;
    }
    void host;
    layer.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'ending-shell';
    layer.appendChild(root);

    const effects = document.createElement('div');
    effects.className = 'ending-effects';
    root.appendChild(effects);

    const card = document.createElement('div');
    card.className = 'ending-card';
    root.appendChild(card);

    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'ending-skip btn-secondary';
    skip.textContent = 'SKIP ▸';
    root.appendChild(skip);

    let index = -1;
    let timer: number | null = null;
    let finished = false;

    const showStep = (i: number) => {
      if (finished) return;
      index = i;
      const step = STEPS[i];
      root.dataset.scene = step.id;
      effects.className = `ending-effects scene-${step.id}`;
      card.innerHTML = `<h2 class="ending-title">${step.title}</h2>
        <p class="ending-text">${step.text}</p>`;
      card.classList.remove('is-in');
      void card.offsetWidth;
      card.classList.add('is-in');
      if (step.id === 'explode') soundEngine.playExplosion(true);
      if (step.id === 'reverse') soundEngine.playFanfare(false);
      if (step.durationMs > 0) {
        timer = window.setTimeout(() => showStep(i + 1), step.durationMs);
      } else {
        showVictory();
      }
    };

    const showVictory = () => {
      if (finished) return;
      finished = true;
      root.dataset.scene = 'victory';
      effects.className = 'ending-effects scene-victory';
      card.innerHTML = `<div class="ending-badge">CAMPAIGN COMPLETE</div>
        <h2 class="ending-title">YOU SAVED THE GALAXY</h2>
        <p class="ending-text">All five sectors are clear. THE ANCIENT ONE is gone, the stars are back, and the planet you call home is full of people again.</p>
        <div class="modal-actions">
          <button type="button" id="ending-hub-btn" class="btn-primary">RETURN TO HUB</button>
        </div>`;
      card.classList.add('is-in');
      skip.hidden = true;
      soundEngine.playFanfare(true);
      card.querySelector<HTMLButtonElement>('#ending-hub-btn')?.addEventListener('click', () => {
        root.remove();
        onExit();
      });
    };

    const skipAll = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      showVictory();
    };

    skip.addEventListener('click', skipAll);
    window.addEventListener('keydown', function onKey(e: KeyboardEvent) {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
        if (!finished) {
          e.preventDefault();
          skipAll();
        } else {
          window.removeEventListener('keydown', onKey);
        }
      }
    });

    showStep(0);
    void index;
  }
}
