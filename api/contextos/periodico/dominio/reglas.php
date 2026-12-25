<?php
// Reglas del periódico.
// Aquí solo hay reglas: nada de base de datos ni de HTTP.
declare(strict_types=1);

/** Dictámenes posibles de la revisión editorial de una noticia. */
const DICTAMENES_EDITORIALES = ['approved', 'rejected', 'changes_requested'];
