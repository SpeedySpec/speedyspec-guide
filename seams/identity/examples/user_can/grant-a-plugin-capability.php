<?php
// A plugin grants its own capability with the user_has_cap filter, which gets the user's capabilities ($allcaps,
// from their roles), the capabilities map_meta_cap() asked for, the arguments and the user. Here anyone who can
// manage options may also view the plugin's reports. A user that doesn't exist has no capabilities.
function guide_grant_reports( $allcaps, $caps, $args, $user ) {
	if ( ! empty( $allcaps['manage_options'] ) ) {
		$allcaps['guide_view_reports'] = true;
	}
	return $allcaps;
}
add_filter( 'user_has_cap', 'guide_grant_reports', 10, 4 );
$admin  = get_user_by( 'email', 'admin@example.org' );
$result = array(
	user_can( 1, 'guide_view_reports' ),
	user_can( $admin, 'manage_options' ),
	user_can( $admin, 'guide_export_reports' ),
	user_can( 999, 'guide_view_reports' ),
	$admin->roles,
);
remove_filter( 'user_has_cap', 'guide_grant_reports', 10 );
$result[] = user_can( 1, 'guide_view_reports' );
return $result;
