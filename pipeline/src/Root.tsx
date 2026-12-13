import React from 'react';
import { Composition } from 'remotion';
import { Episodio, duracaoTotal } from './biblioteca/Episodio';
import { Thumb } from './biblioteca/Thumb';
import { EP001 } from './episodios/EP001';
import { FPS } from './biblioteca/tema';
import { Incidente, duracaoIncidente } from './biblioteca/Incidente';
import { TESTE } from './episodios/TESTE';
import { TESTE2 } from './episodios/TESTE2';
import { TAKE } from './episodios/TAKE';
import { TAKE2 } from './episodios/TAKE2';
import { TAKE3 } from './episodios/TAKE3';
import { TAKE4 } from './episodios/TAKE4';
import { TAKE5 } from './episodios/TAKE5';
import { TAKE6 } from './episodios/TAKE6';
import { TAKE7 } from './episodios/TAKE7';
import { Teste3D } from './episodios/Teste3D';
import { Curto01, CURTO01_FRAMES } from './episodios/Curto01';
import { Curto01v2, CURTO01V2_FRAMES } from './episodios/Curto01v2';
import { Curto04, CURTO04_FRAMES } from './episodios/Curto04';
import { TesteFala, TESTE_FALA_FRAMES } from './episodios/TesteFala';
import { Curto05, CURTO05_FRAMES, Curto05Thumb } from './episodios/Curto05';
import { CALIBRA } from './episodios/CALIBRA';
import { EpisodioV2View, duracaoEpisodioV2 } from './biblioteca/Motor';

export const Root: React.FC = () => (
  <>
    <Composition id="EP001-Longo" component={Episodio} durationInFrames={duracaoTotal(EP001)} fps={FPS} width={1920} height={1080} defaultProps={{ storyboard: EP001, vertical: false }} />
    <Composition id="EP001-Short" component={Episodio} durationInFrames={duracaoTotal(EP001)} fps={FPS} width={1080} height={1920} defaultProps={{ storyboard: EP001, vertical: true }} />
    <Composition id="Thumb" component={Thumb} durationInFrames={1} fps={FPS} width={1280} height={720} defaultProps={{ titulo: 'NUNCA OLHE PARA A BOMBA 3' }} />
    <Composition id="TESTE-Longo" component={Incidente} durationInFrames={duracaoIncidente(TESTE)} fps={FPS} width={1920} height={1080} defaultProps={{ storyboard: TESTE }} />
    <Composition id="TESTE-Short" component={Incidente} durationInFrames={duracaoIncidente(TESTE)} fps={FPS} width={1080} height={1920} defaultProps={{ storyboard: TESTE }} />
    <Composition id="ROSTOS-Longo" component={Incidente} durationInFrames={duracaoIncidente(TESTE2)} fps={FPS} width={1920} height={1080} defaultProps={{ storyboard: TESTE2 }} />
    <Composition id="ROSTOS-Short" component={Incidente} durationInFrames={duracaoIncidente(TESTE2)} fps={FPS} width={1080} height={1920} defaultProps={{ storyboard: TESTE2 }} />
    <Composition id="TAKE-Longo" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE)} fps={FPS} width={1920} height={1080} defaultProps={{ ep: TAKE }} />
    <Composition id="TAKE-Short" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE)} fps={FPS} width={1080} height={1920} defaultProps={{ ep: TAKE }} />
    <Composition id="TAKE2-Longo" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE2)} fps={FPS} width={1920} height={1080} defaultProps={{ ep: TAKE2 }} />
    <Composition id="TAKE2-Short" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE2)} fps={FPS} width={1080} height={1920} defaultProps={{ ep: TAKE2 }} />
    <Composition id="TAKE3-Longo" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE3)} fps={FPS} width={1920} height={1080} defaultProps={{ ep: TAKE3 }} />
    <Composition id="TAKE3-Short" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE3)} fps={FPS} width={1080} height={1920} defaultProps={{ ep: TAKE3 }} />
    <Composition id="TAKE4-Longo" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE4)} fps={FPS} width={1920} height={1080} defaultProps={{ ep: TAKE4 }} />
    <Composition id="TAKE4-Short" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE4)} fps={FPS} width={1080} height={1920} defaultProps={{ ep: TAKE4 }} />
    <Composition id="TAKE5-Longo" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE5)} fps={FPS} width={1920} height={1080} defaultProps={{ ep: TAKE5 }} />
    <Composition id="CALIBRA" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(CALIBRA)} fps={FPS} width={1920} height={1080} defaultProps={{ ep: CALIBRA }} />
    <Composition id="TAKE5-Short" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE5)} fps={FPS} width={1080} height={1920} defaultProps={{ ep: TAKE5 }} />
    <Composition id="TAKE6-Longo" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE6)} fps={FPS} width={1920} height={1080} defaultProps={{ ep: TAKE6 }} />
    <Composition id="TAKE6-Short" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE6)} fps={FPS} width={1080} height={1920} defaultProps={{ ep: TAKE6 }} />
    <Composition id="TAKE7-Longo" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE7)} fps={FPS} width={1920} height={1080} defaultProps={{ ep: TAKE7 }} />
    <Composition id="TAKE7-Short" component={EpisodioV2View} durationInFrames={duracaoEpisodioV2(TAKE7)} fps={FPS} width={1080} height={1920} defaultProps={{ ep: TAKE7 }} />
    <Composition id="TESTE3D" component={Teste3D} durationInFrames={300} fps={30} width={1920} height={1080} />
    <Composition id="CURTO01" component={Curto01} durationInFrames={CURTO01_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="CURTO04" component={Curto04} durationInFrames={CURTO04_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CURTO05" component={Curto05} durationInFrames={CURTO05_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CURTO05-THUMB" component={Curto05Thumb} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="TESTE-FALA" component={TesteFala} durationInFrames={TESTE_FALA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CURTO01V2" component={Curto01v2} durationInFrames={CURTO01V2_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
