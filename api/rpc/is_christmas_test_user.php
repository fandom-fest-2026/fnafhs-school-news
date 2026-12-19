<?php
// is_christmas_test_user() -> boolean  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    return fn_is_christmas_test_user($uid);
};
