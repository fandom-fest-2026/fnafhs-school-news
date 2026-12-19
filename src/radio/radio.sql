create table if not exists public.radio_canciones(
  id bigint generated always as identity primary key, titulo text not null,
  icono text not null default '🎵', url text not null unique,
  orden int not null default 0, activa boolean not null default true);
alter table public.radio_canciones enable row level security;
drop policy if exists radio_leer on public.radio_canciones;
create policy radio_leer on public.radio_canciones for select using (activa);
grant select on public.radio_canciones to anon, authenticated;
insert into public.radio_canciones(titulo,icono,url,orden) values
('Nightmare: Great Escape','👁️','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393643/Cancion_de_los_NIGHMARE_GREAT_ESCAPE_Cancion_y_Letra_Edd00chan_w_Tricker_FNAFHS.mp3',1),
('Ya me lo sé','🎤','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393635/B.O.Y.S._-_YA_ME_LO_SE.mp3',2),
('Puedo continuar','🔥','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393635/EddoSaster_-_PUEDO_CONTINUAR_Canci%C3%B3n_de_F%C3%89LIX_-_ft_Yurifox_FHS_ORIGINAL.mp3',3),
('Canción de Spring (remake)','🌿','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393634/CANCI%C3%93N_DE_SPRING_REMAKE_Edd00chan_ft_doblecero_akichan_FHS.mp3',4),
('Sueños de verdad (BXB)','💫','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393631/SUE%C3%91OS_DE_VERDAD_-_Version_BXB_ESPECIAL_FHS.mp3',5),
('Todo lo que quiero','💖','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393630/TODO_LO_QUE_QUIERO_VERSI%C3%93N_COMPLETA_FNAFHS_T2.mp3',6),
('Tick Tock','⏰','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393628/Tick_Tock_Canci%C3%B3n_original_FOX_FHS.mp3',7),
('Cuenta conmigo','🤝','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393623/CUENTA_COMIGO_-_JOY_Y_BON_DUETO_ORIGINAL_SERIE_ANIMADA_FNAFHS_2.mp3',8),
('Jitter Doll (Puppet)','🎎','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393624/JITTER_DOLL_COVER_-_Canci%C3%B3n_Puppet_SERIE_ANIMADA_FNAFHS_2.mp3',9),
('No más','✋','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393624/NO_MAS_-_EDD00CHAN_FT_AKICHAN_FNAFHS_ORIGINAL.mp3',10),
('Una amistad (Onnie)','🧸','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393625/UNA_AMISTAD_Ft._ReubenMaster_-_Canci%C3%B3n_de_Onnie.mp3',11),
('Qué genial es ser malo','😈','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393621/QUE_GENIAL_ES_SER_MALO_-_CANCI%C3%93N_DE_OWYNN_FNAFHS_2.mp3',12),
('Yo lo quiero así','🎸','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393619/YO_LO_QUIERO_AS%C3%8D_-_B.O.Y.S._Especial_canci%C3%B3n_SERIE_ANIMADA_FNAFHS_2.mp3',13),
('Lo que siento','🌸','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393618/LO_QUE_SIENTO_-_CANCI%C3%93N_SPRING_MEG_Aki_-_DobleCero_FT._Edd00chan_SERIE_ANIMADA_FNAFHS_2.mp3',14),
('Noche de terror','🎃','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393616/NOCHE_DE_TERROR_HOMENAJE_FNAFHS_Especial_Halloween.mp3',15),
('No puedo ni respirar','🎩','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393617/NO_PUEDO_NI_RESPIRAR_-_CANCION_FRED_FREDDY_SERIE_ANIMADA_FNAFHS_2.mp3',16),
('Unidos somos más fuertes','💪','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393609/UNIDOS_SOMOS_MAS_FUERTES_Shape_of_you_Cover_FNAFHS.mp3',17),
('Al revés','🙃','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393611/AL_REV%C3%89S_-_Edd00chan_ft._Piyoasdf_SERIE_ANIMADA_FNAFHS_2.mp3',18),
('¿Eres lobo o cordero?','🐺','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393609/Eres_Lobo_o_Cordero_COVER_-_Edd00chan_ft_Itsfandubtime_SERIE_ANIMADA_FNAFHS_2.mp3',19),
('No hay arreglo','🔧','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393606/NO_HAY_ARREGLO_-_I_CAN_T_FIX_YOU_COVER_VERSION_COMPLETA_-_Edd00chan_w_Akichan_FNAFHS_T2.mp3',20),
('Rookie','🚀','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393608/INOKI_-_ROOKIE_COVER_-_Edd00chan_w_LUCYCHAN_FNAFHS_2.mp3',21),
('Sé quién soy','🪞','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393600/SE_QUIEN_SOY_-_VIDEOCLIP_LETRA_-_Edd00chan_DobleCero_FNAFHS_2.mp3',22),
('Canción de Towntrap','🪤','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393608/CANCION_DE_TOWNTRAP_-_Edd00chan_w_iTowngameplay_FNAFHS_2.mp3',23),
('Soy tu problema','⚡','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393596/SOY_TU_PROBLEMA_-_Cover_en_Espa%C3%B1ol_-_Edd00chan_w_Tricker_Canci%C3%B3n_y_letra_FNAFHS.mp3',24),
('Mundo, dime','🎄','https://res.cloudinary.com/ddyzo0urs/video/upload/v1796495695/MUNDO_DIME_-_Cover_Santa_Tell_me_-_Edd00chan_w_Doblecero_Angie_Mrdaster_ESPECIAL_FNAFHS.mp3',25),
('Sra. Cara de Papa','🥔','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393596/SRA_CARA_DE_PAPA_-_MRS_POTATO_HEAD_COVER_Canci%C3%B3n_y_letra_Edd00chan_w_Angie_FNAFHS.mp3',26),
('Gravity Falls intro','🌲','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393596/GRAVITY_FALLS_INTRO_COVER_-_Edd00chan_w_NZFandubs_Cancion_y_letra_FNAFHS.mp3',27),
('Canción Marionette','🎭','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393596/Canci%C3%B3n_Marionette_Canci%C3%B3n_y_letra_Edd00chan_w_Piyoasdf_FNAFHS.mp3',28),
('Nadie me derrumbará','🛡️','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393596/NADIE_ME_DERRUMBARA_-_Drag_me_down_Cover_-_Cancion_y_letra_Edd00chan_w_Alejandro_FNAFHS.mp3',29),
('Closer','🌃','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393590/CLOSER_-_COVER_EN_ESPA%C3%91OL_-_Edd00chan_w_Yuri_fox_Cancion_y_letra_FNAFHS.mp3',30),
('Bonetrousle (Halloween 2)','💀','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393585/Especial_Halloween_2_Bonetrousle_COVER_SERIE_ANIMADA_FNAFHS.mp3',31),
('Soy más fuerte que tú','🌑','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393587/SOY_M%C3%81S_FUERTE_QUE_T%C3%9A_-_SHADOW_FREDDY_COVER_Canci%C3%B3n_y_letra_edd00chan_w_itsfandubtime_FNAFHS.mp3',32),
('Volverás a brillar','🌟','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393583/DUETO_JOY_Y_BON_-_VOLVERAS_A_BRILLAR_Cancion_y_letra_Edd00chan_w_Lucychan_-_Dualkey_FNAFHS.mp3',33),
('La canción de Loon','🌙','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393580/LA_CANCION_DE_LOON_Canci%C3%B3n_y_Letra_-_Edd00chan_w_Hyu_FNAFHS.mp3',34),
('Voy a brillar','👑','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393579/Chandelier_Cover_-_GOLDEN_FREDDY_VOY_A_BRILLAR_Canci%C3%B3n_y_letra_Edd00chan_w_Titovash_FNAFHS.mp3',35),
('Quiero gritarlo','🐰','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393579/CANCION_DE_BON_QUIERO_GRITARLO_Canci%C3%B3n_y_letra_Edd00chan_w_DUALKEYX_FNAFHS.mp3',36),
('Lucharé por mis sueños','🐤','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393577/CANCION_DE_CHICA_LUCHARE_POR_MIS_SUE%C3%91OS_Canci%C3%B3n_y_letra_Edd00chan_FNAFHS.mp3',37),
('Rap de los animatrónicos','🤖','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393577/EL_RAP_DE_LOS_ANIMATRONICOS_Canci%C3%B3n_y_letra_edd00chan_w_Doblecero_-_Cole_Rolland_FNAFHS.mp3',38),
('Rap de Springtrap','🐇','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393572/RAP_DE_SPRINGTRAP_-_Cancion_Letra_-_Edd00chan_w_Doblecero_FNAFHS.mp3',39),
('Canción Tankman (FNF)','🪖','https://res.cloudinary.com/ddyzo0urs/video/upload/v1797393571/Canci%C3%B3n_Tankman_FNF_FNFHS.mp3',40)
on conflict (url) do nothing;

-- portadas (opcional): pega la URL de cada imagen en esta columna
alter table public.radio_canciones add column if not exists portada text;
