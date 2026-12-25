<?php
// Contexto «periodico»: Noticias del periódico escolar, su revisión editorial y los comentarios.
declare(strict_types=1);

return [
    'proposito' => 'Noticias del periódico escolar, su revisión editorial y los comentarios.',
    'codigo' => [
        'dominio/reglas.php',
    ],
    'tablas' => [
        'articles', 'article_editorial_reviews', 'comments', 'comment_replies', 'comment_reactions',
    ],
    'vistas' => [
        // 'invoker' = aplica también las reglas de lectura de la tabla base.
        'articles_feed' => ['base' => 'articles', 'invoker' => true,
            'cols' => ['id', 'title', 'subtitle', 'excerpt' => "LEFT(COALESCE(NULLIF(`subtitle`, ''), `content`), 155)", 'image_url', 'video_url', 'category', 'day_of_week', 'edition_date', 'created_at', 'author_id', 'status']],
    ],
    'casos_de_uso' => [
        'fnafhs_review_article_editorial',
    ],
];
