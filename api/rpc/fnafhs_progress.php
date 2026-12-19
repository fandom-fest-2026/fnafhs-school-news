<?php
// fnafhs_progress(p_user uuid = null) -> jsonb  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    return fn_progress(fn_arg_uuid($a, 'p_user', false, null), $uid);
};
