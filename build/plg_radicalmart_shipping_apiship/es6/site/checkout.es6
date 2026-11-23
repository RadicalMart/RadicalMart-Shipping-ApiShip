/*
 * @package     RadicalMart Shipping ApiShip Plugin
 * @subpackage  plg_radicalmart_shipping_apiship
 * @version     __DEPLOY_VERSION__
 * @author      RadicalMart Team - radicalmart.ru
 * @copyright   Copyright (c) 2026 RadicalMart. All rights reserved.
 * @license     GNU/GPL license: https://www.gnu.org/copyleft/gpl.html
 * @link        https://radicalmart.ru/
 */

"use strict";

import MessagesService from "../utils/messages.es6";
import {ClassLoaderUtil} from "../utils/class-loader.es6";
import {ElementsUtil} from "../utils/elements.es6";
import {EventsUtil} from "../utils/events.es6";

class RadicalMartShippingApiShipCheckout {
	initialize = false;

	initialization() {
		if (this.initialize) {
			return;
		}

		this.el_form = ElementsUtil.getElementByAttribute('radicalmart-checkout', 'form');
		if (!this.el_form) {
			return;
		}

		this.el_messages = ElementsUtil.getElementsByAttribute('radicalmart-checkout-display', 'shipping.message');
		this.el_errors = ElementsUtil.getElementsByAttribute('radicalmart-checkout-display', 'shipping.error');
		this.el_tariff = ElementsUtil.getElementByAttribute('radicalmart-shipping-apiship-checkout', 'tariff');
		this.messages = new MessagesService({
			prefix: 'ApiShip',
			owner: this,
			error: this.el_errors[0],
			loading: ElementsUtil.getElementByAttribute('radicalmart-shipping-apiship-checkout', 'loading')
		});

		try {
			this.el_point_id = document.querySelector('[name="jform[shipping][point][id]"]');
			this.el_address_string = document.querySelector('[name="jform[shipping][address][string]"]');

			if (this.el_tariff) {
				if (this.el_point_id) {
					let el_points = ElementsUtil.getClosestByAttribute(
						'radicalmart-shipping-apiship-field-points', 'container', this.el_point_id);
					if (el_points) {
						el_points.addEventListener('balloonopen', () => {
							this.el_tariff.style.display = 'none';
						});
						el_points.addEventListener('balloonclose', () => {
							this.el_tariff.style.display = '';
						});
					}
				} else if (this.el_address_string) {
					let el_addresses = ElementsUtil.getClosestByAttribute(
						'radicalmart-shipping-apiship-field-addresses', 'container', this.el_address_string);
					if (el_addresses) {
						el_addresses.addEventListener('address_not_valid', () => {
							this.el_tariff.style.display = 'none';
						});
						el_addresses.addEventListener('address_valid', () => {
							this.el_tariff.style.display = '';
						});
					}
				}
			}

			let el_tariff_id = document.querySelector('[name="jform[shipping][tariff][id]"]'),
				el_tariff_container = ElementsUtil.getClosestByAttribute(
					'radicalmart-shipping-apiship-field-tariffs', 'container', el_tariff_id),
				field = ClassLoaderUtil.getInstance('RadicalMartShippingApiShipFieldTariffs', el_tariff_container);
			if (el_tariff_container && !field?.initialize) {
				el_tariff_container.addEventListener('onRadicalMartShippingApiShipFieldTariffsAfterInitialization', () => {
					this.loadTariffs().then();
				}, {once: true});
			}

			this.initialize = true;
			EventsUtil.triggerCustomEvent('onRadicalMartShippingApiShipCheckoutAfterInitialization',
				{instance: this}, document, this.constructor.name);
			this.loadTariffs().then();
		} catch (error) {
			this.messages.error(error);
			this.messages.loading(false);
		}
	}

	displayMessages(event) {
		if (!this.initialize) {
			return;
		}

		this.messages.loading(false);
		this.el_messages.forEach((el_element) => {
			let message = event.detail?.shipping?.message;
			el_element.style.display = (message) ? '' : 'none';
			if (message) {
				el_element.innerHTML = message.replace(/(\r\n|\n|\r)/gm, '<br>');
			}
		});
		this.el_errors.forEach((el_element) => {
			let error = event.detail?.shipping?.error;
			el_element.style.display = (error) ? '' : 'none';
			if (error) {
				el_element.innerHTML = error.replace(/(\r\n|\n|\r)/gm, '<br>');
			}
		});
	}

	async loadTariffs() {
		if (!this.initialize) {
			return;
		}

		let el_tariff = document.querySelector('[name="jform[shipping][tariff][id]"]'),
			el_container = ElementsUtil.getClosestByAttribute(
				'radicalmart-shipping-apiship-field-tariffs', 'container', el_tariff),
			field = ClassLoaderUtil.getInstance('RadicalMartShippingApiShipFieldTariffs', el_container);
		if (!field?.initialize) {
			return;
		}

		let canBeLoaded = (this.el_point_id)
			? parseInt(this.el_point_id.value, 10) > 0
			: !!this.el_address_string?.value;
		if (!canBeLoaded) {
			if (this.el_tariff) {
				this.el_tariff.style.display = 'none';
			}
			this.messages.loading(false);
			if (parseInt(el_tariff.value, 10) > 0) {
				el_tariff.value = '0';
				window.RadicalMartCheckout().updateDisplayData();
			}

			return;
		}

		this.el_errors.forEach((el_element) => {
			el_element.style.display = 'none';
		});
		this.el_messages.forEach((el_element) => {
			el_element.style.display = 'none';
		});
		this.messages.loading();

		try {
			await field.loadList();
			if (this.el_tariff) {
				this.el_tariff.style.display = '';
			}
		} catch (error) {
			this.messages.error(error);
		} finally {
			this.messages.loading(false);
		}
	}

	updateShippingPrice() {
		this.messages.loading();
		window.RadicalMartCheckout().updateDisplayData();
	}
}

// Loader
/** @type {RadicalMartShippingApiShipCheckout} */
let instance = ClassLoaderUtil.toWindow(RadicalMartShippingApiShipCheckout);
document.addEventListener('DOMContentLoaded', () => {
	instance.initialization();
});
document.addEventListener('onRadicalMartCheckoutAfterUpdateDisplayData', (event) => {
	instance.displayMessages(event);
});
