<?php
// Active plugins whose files are gone are deactivated, and their errors come back keyed by plugin.
update_option( 'active_plugins', array( 'payments/payments.php', 'gone/gone.php', 'shop/shop.php' ) );
$invalid = validate_active_plugins();
return array(
	array_map( 'guide_error_code', $invalid ),
	get_option( 'active_plugins' ),
);
function guide_error_code( $error ) {
	return $error->get_error_code();
}
