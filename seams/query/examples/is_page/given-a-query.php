<?php
// is_page() asks the main query, $wp_query: here one set by hand for a page, without the database. A page is matched
// by its ID, title or slug, each compared as a string; without a main query is_page() raises _doing_it_wrong() and
// answers false.
$page        = (object) array( 'ID' => 42, 'post_title' => 'About Us', 'post_name' => 'about' );
$q           = new WP_Query();
$q->is_page  = true;
$q->queried_object    = $page;
$q->queried_object_id = 42;
$GLOBALS['wp_query'] = $q;
return array( is_page(), is_page( 42 ), is_page( '42' ), is_page( 'About Us' ), is_page( 'about' ), is_page( array( 'contact', 'about' ) ), is_page( 'contact' ) );
