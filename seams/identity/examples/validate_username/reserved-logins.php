<?php
// validate_username() checks a login is unchanged by sanitize_user() in strict mode and not empty, and passes the answer
// to the validate_username filter. A plugin's named callback also refuses logins it reserves. The example removes its
// callback afterwards.
function guide_reserve_logins( $valid, $username ) {
	return $valid && ! in_array( strtolower( $username ), array( 'root', 'webmaster' ), true );
}

add_filter( 'validate_username', 'guide_reserve_logins', 10, 2 );
$result = array(
	validate_username( 'ada' ),
	validate_username( 'root' ),
	validate_username( 'ada!' ),
	validate_username( '' ),
);
remove_filter( 'validate_username', 'guide_reserve_logins', 10 );
return $result;
