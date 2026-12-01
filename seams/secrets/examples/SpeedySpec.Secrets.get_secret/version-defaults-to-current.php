<?php
// get_secret()'s $version defaults to SecretVersion::CURRENT. Pass SecretVersion::PREVIOUS, never a bare string, for
// the value the last set replaced.
$version = ( new ReflectionFunction( 'SpeedySpec\Secrets\get_secret' ) )->getParameters()[1];
return array( $version->isOptional(), $version->getDefaultValueConstantName(), $version->getDefaultValue() );
