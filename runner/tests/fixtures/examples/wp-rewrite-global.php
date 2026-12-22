<?php
// Whether the runtime side declares get_option(), and the class of the $wp_rewrite global it created, if any.
return array( function_exists( 'get_option' ), isset( $GLOBALS['wp_rewrite'] ) ? get_class( $GLOBALS['wp_rewrite'] ) : null );
