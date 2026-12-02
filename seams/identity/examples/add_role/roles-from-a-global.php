<?php
// With a $wp_user_roles global, the roles come from it and are never saved: use_db is false, so add_role() writes no
// option. A list of capabilities becomes each one granted, and an existing or empty role is refused with null. The
// example removes its role and the global and puts the site's roles back.
global $wp_roles, $wp_user_roles;
$guide_site_roles = $wp_roles;
$wp_user_roles    = array(
	'subscriber' => array(
		'name'         => 'Subscriber',
		'capabilities' => array( 'read' => true ),
	),
);
$wp_roles = new WP_Roles();
$role     = add_role( 'guide_reviewer', 'Reviewer', array( 'read', 'edit_posts' ) );
$result   = array(
	get_class( $role ),
	$role->capabilities,
	wp_roles()->use_db,
	wp_roles()->get_names(),
	add_role( 'guide_reviewer', 'Again' ),
	add_role( '', 'Empty' ),
);
remove_role( 'guide_reviewer' );
unset( $GLOBALS['wp_user_roles'] );
$wp_roles = $guide_site_roles;
return $result;
