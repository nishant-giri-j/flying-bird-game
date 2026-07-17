import { useState, useEffect, useRef, useCallback } from 'react';

const GRAVITY = 0.6;
const FLAP_STRENGTH = -8;
const PIPE_SPEED = 3;
const PIPE_WIDTH = 60;
const PIPE_GAP = 150;
const BIRD_WIDTH = 34;
const BIRD_HEIGHT = 24;
const BIRD_START_X = 50;
const GAME_HEIGHT = 600;
const GROUND_HEIGHT = 112;

export default function Game() {
  const [gameState, setGameState] = useState('START'); // START, PLAYING, PAUSED, GAME_OVER
  const [birdPos, setBirdPos] = useState(GAME_HEIGHT / 2);
  const [birdVelocity, setBirdVelocity] = useState(0);
  const [pipes, setPipes] = useState([]);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  
  const requestRef = useRef();
  const stateRef = useRef({
    gameState,
    birdPos,
    birdVelocity,
    pipes,
    score
  });

  // Sync state to ref for animation frame
  useEffect(() => {
    stateRef.current = { gameState, birdPos, birdVelocity, pipes, score };
  }, [gameState, birdPos, birdVelocity, pipes, score]);

  useEffect(() => {
    const savedHighScore = localStorage.getItem('flappyHighScore');
    if (savedHighScore) {
      setHighScore(parseInt(savedHighScore, 10));
    }
  }, []);

  const spawnPipe = useCallback((xPos) => {
    const minHeight = 50;
    const maxHeight = GAME_HEIGHT - GROUND_HEIGHT - PIPE_GAP - minHeight;
    const topHeight = Math.floor(Math.random() * (maxHeight - minHeight + 1) + minHeight);
    return {
      x: xPos,
      topHeight,
      passed: false
    };
  }, []);

  const startGame = () => {
    setGameState('PLAYING');
    setBirdPos(GAME_HEIGHT / 2);
    setBirdVelocity(FLAP_STRENGTH);
    setPipes([spawnPipe(400), spawnPipe(650)]);
    setScore(0);
  };

  const jump = useCallback(() => {
    if (gameState === 'PLAYING') {
      setBirdVelocity(FLAP_STRENGTH);
    } else if (gameState === 'START' || gameState === 'GAME_OVER') {
      startGame();
    }
  }, [gameState]);

  const handleKeyDown = useCallback((e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      jump();
    }
  }, [jump]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const updateGame = useCallback(() => {
    if (stateRef.current.gameState !== 'PLAYING') return;

    let { birdPos: currentBirdPos, birdVelocity: currentVelocity, pipes: currentPipes, score: currentScore } = stateRef.current;

    // Physics
    let newVelocity = currentVelocity + GRAVITY;
    let newBirdPos = currentBirdPos + newVelocity;

    // Collision with ground
    if (newBirdPos >= GAME_HEIGHT - GROUND_HEIGHT - BIRD_HEIGHT) {
      newBirdPos = GAME_HEIGHT - GROUND_HEIGHT - BIRD_HEIGHT;
      gameOver();
      return;
    }

    // Collision with ceiling
    if (newBirdPos <= 0) {
      newBirdPos = 0;
      newVelocity = 0;
    }

    // Pipes logic
    let newPipes = currentPipes.map(pipe => ({ ...pipe, x: pipe.x - PIPE_SPEED }));

    // Remove off-screen pipes and spawn new ones
    if (newPipes.length > 0 && newPipes[0].x < -PIPE_WIDTH) {
      newPipes.shift();
      const lastPipeX = newPipes[newPipes.length - 1].x;
      newPipes.push(spawnPipe(lastPipeX + 250));
    }

    // Collision with pipes and scoring
    for (let i = 0; i < newPipes.length; i++) {
      let p = newPipes[i];
      
      // Bounding boxes
      const birdBox = {
        left: BIRD_START_X,
        right: BIRD_START_X + BIRD_WIDTH,
        top: newBirdPos,
        bottom: newBirdPos + BIRD_HEIGHT
      };

      const topPipeBox = {
        left: p.x,
        right: p.x + PIPE_WIDTH,
        top: 0,
        bottom: p.topHeight
      };

      const bottomPipeBox = {
        left: p.x,
        right: p.x + PIPE_WIDTH,
        top: p.topHeight + PIPE_GAP,
        bottom: GAME_HEIGHT - GROUND_HEIGHT
      };

      // Check collision
      if (
        birdBox.right > topPipeBox.left &&
        birdBox.left < topPipeBox.right &&
        (birdBox.top < topPipeBox.bottom || birdBox.bottom > bottomPipeBox.top)
      ) {
        gameOver();
        return;
      }

      // Score
      if (!p.passed && p.x + PIPE_WIDTH < BIRD_START_X) {
        p.passed = true;
        currentScore += 1;
        setScore(currentScore);
      }
    }

    setBirdPos(newBirdPos);
    setBirdVelocity(newVelocity);
    setPipes(newPipes);

    requestRef.current = requestAnimationFrame(updateGame);
  }, [spawnPipe]);

  const gameOver = () => {
    setGameState('GAME_OVER');
    const finalScore = stateRef.current.score;
    if (finalScore > highScore) {
      setHighScore(finalScore);
      localStorage.setItem('flappyHighScore', finalScore);
    }
  };

  useEffect(() => {
    if (gameState === 'PLAYING') {
      requestRef.current = requestAnimationFrame(updateGame);
    }
    return () => cancelAnimationFrame(requestRef.current);
  }, [gameState, updateGame]);

  return (
    <div className="game-container" onMouseDown={jump}>
      {gameState === 'GAME_OVER' && <div className="flash"></div>}
      
      <div className={`background-city ${gameState !== 'PLAYING' ? 'paused' : ''}`}></div>
      
      {pipes.map((pipe, i) => (
        <div key={i}>
          <div 
            className="pillar pillar-top" 
            style={{ 
              left: `${pipe.x}px`, 
              height: `${pipe.topHeight}px`,
              top: 0 
            }}
          ></div>
          <div 
            className="pillar pillar-bottom" 
            style={{ 
              left: `${pipe.x}px`, 
              top: `${pipe.topHeight + PIPE_GAP}px`,
              bottom: `${GROUND_HEIGHT}px`
            }}
          ></div>
        </div>
      ))}

      <div 
        className={`ground ${gameState !== 'PLAYING' ? 'paused' : ''}`}
      ></div>

      <div 
        className={`bird ${gameState === 'GAME_OVER' ? 'dead' : ''}`}
        style={{ 
          top: `${birdPos}px`, 
          left: `${BIRD_START_X}px`,
          transform: `rotate(${Math.min(birdVelocity * 3, 90)}deg)` 
        }}
      >
        <div className="wing"></div>
      </div>

      <div className="ui-layer">
        {gameState === 'PLAYING' && (
          <div className="score-display">{score}</div>
        )}

        {gameState === 'START' && (
          <div className="overlay">
            <div className="overlay-content">
              <h1>FLAPPY PIXEL</h1>
              <p>Press Space to Flap</p>
              <button className="btn" onClick={startGame}>START</button>
            </div>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="overlay">
            <div className="overlay-content">
              <h1>GAME OVER</h1>
              <div className="score-box">
                <p>SCORE: {score}</p>
                <p>BEST: {highScore}</p>
              </div>
              <button className="btn" onClick={startGame}>RESTART</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
